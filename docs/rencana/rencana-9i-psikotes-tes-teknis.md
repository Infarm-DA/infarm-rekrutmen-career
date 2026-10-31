# Rencana 9i — psikotes + tes teknis satu link (pilihan B), digabung dengan sisa 9h

Disusun 30 Oktober 2026; diperbarui sesudah jawaban HRD atas benturan (9i, hari yang sama).
**Tahap 0–4 sudah dibangun** (commit `9f04a19`, `ec4c2c5`, `242958d`, `059bfe6`, Tahap 4
31 Oktober 2026); sisanya belum. Tahap 0 juga sudah dirilis ke produksi (`main` @ `e6bae39`, 31 Oktober 2026).
Keputusan atas laporan Tahap 0 (A strategi rilis, B izin, C konsistensi mapping) sudah masuk. Keputusan: `docs/keputusan-alur-ui-2026-10.md`
bagian 9h & 9i. Kalau berkas ini berselisih dengan dokumen keputusan, dokumen keputusan
yang menang.

Cara uji tiap tahap: typecheck + `cek:*` (pengunci baru untuk setiap aturan), bila perlu
API langsung ke staging (data berawalan uji, surat ditahan). Playwright, katalog
screenshot, dan uji menyeluruh di akhir.

## Bentuk B dalam satu paragraf

Sesi tes (`test_sessions`) tetap pintu masuk dan pemilik link. Tautan ujian
(`screening_submissions` jenis `UJIAN`) tetap tempat soal & jawaban tes teknis, tetapi
untuk alur baru **diterbitkan bersama sesinya, tanpa token sendiri** (kolom token sudah
boleh kosong sejak prescreening WA), dan **dikaitkan ke sesi**. Kandidat membuka
`/t/[token]` → data diri → psikotes → halaman tes teknis di dalam `/t/[token]`, yang
hanya terbuka kalau semua tes psikotes sudah selesai (dijaga server). Karena tautan ujian
alur baru tidak punya token, tidak ada jalan masuk lain yang bisa melewati kunci itu.

## Tahap 0 — perbaikan "lolos tes teknis → Interview" (9i butir 13), alur lama — **SELESAI**

Juga dibawa ke `main` sebagai perbaikan tersendiri: branch `perbaikan-lolos-tes-teknis`
(commit `e6bae39`, belum di-merge) — supaya kandidat Tes teknis produksi bisa dipindah
selama menunggu rilis.

Dibangun: `jalurLolosTes()` (`tidak-lolos.ts`), Tinjau hasil memanggil keputusan atas
jawaban ujian di tab Tes teknis, route `DECIDE` menolak "lanjut interview" di tab itu,
route jawaban screening hanya menerima LANJUT tes teknis dari tab Tes teknis. `cek:tahap`.

Rancangan awalnya:

- Masalah (dari kode): tab Tes teknis hanya punya Kirim tautan ujian · Tinjau hasil ·
  Buka sesi (`LamaranList.tsx:620`). "Lolos" di Tinjau hasil mengirim `DECIDE INTERVIEW`,
  yang sudah tercatat sejak lolos psikotes → ditolak `setHiringDecision()` (BUG-005,
  `sessions.ts:730`). Yang memindahkan sebenarnya keputusan `LANJUT` atas tautan ujian
  (`tahap.ts:592`), hanya tersedia lewat API.
- Perbaikan: di tab Tes teknis, "Lolos, lanjut interview" memanggil keputusan atas tautan
  ujiannya (`tinjauJawaban(LANJUT)`, jalur yang sudah dipakai uji E2E). Cadangkan & Tidak
  lolos tetap jalur sesi yang sekarang (sudah benar). Aturan "tombol mana memanggil apa"
  dibuat murni (mis. `keputusanTabTeknis()`), dipakai layar & route.
- Route `DECIDE INTERVIEW` di tab Tes teknis menolak dengan kalimat yang menunjuk tombol
  yang benar, bukan "sudah tercatat".
- Ujian yang **belum dijawab**: "Lolos" mati beserta sebabnya (menunggu jawaban).
- Migrasi: tidak ada. Pengunci: `cek:tahap` (Tes teknis + LANJUT → Interview; DECIDE
  INTERVIEW berulang tetap ditolak).

## Tahap 1 — Perpanjang link (9h butir 1) — **SELESAI**

Dibangun: `JendelaPerpanjang` (Lolos CV mode aplikasi, Psikotes, Tes teknis),
`perpanjangSesi()`, `perpanjangTautan()`, aksi `PERPANJANG` di route sesi & tautan,
catatan `PERPANJANG_LINK`; `cek:sesi`. Aksi lama REOPEN/BUKA_KEMBALI tetap di server.

Rancangan awalnya:

- Menggantikan "Buka kembali" untuk sesi tes dan tautan `/s/` (prescreening aplikasi,
  ujian). Tanggal + jam WIB (bawaan 23.59), tidak boleh lampau, alasan opsional; siapa,
  kapan, tenggat lama → baru dicatat (`review_logs` / `catatan_pengaturan`, tanpa tabel
  baru). Link sama; ditampilkan dengan Salin, dan pembukaannya dicatat.
- Aturan murni di `sesi-buka.ts` / `tautan-buka.ts` diganti satu pemeriksa tenggat;
  `cek:sesi`, `cek:screening` diperbarui (akhir-hari dicabut).
- Disiapkan untuk 9i: fungsi yang sama menerima "sesi + tautan ujian yang terkait" dan
  memajukan keduanya dalam **satu transaksi** (dipakai mulai Tahap 6).
- Migrasi: tidak ada.

## Tahap 2 — status "Dibuka" & lencana keadaan (9h butir 6, jawaban 4 & 9) — **SELESAI**

Dibangun: `src/lib/lencana-tes.ts` (murni, `cek:tahap`) — `lencanaPsikotes()`,
`lencanaTautan()`, `kanalKirim()`; lencana di baris Lolos CV (mode aplikasi), Psikotes,
dan Tes teknis; kanal dari catatan kiriman (email TERKIRIM, WhatsApp DIBUKA_WA). Akses
halaman `/s/` tidak lagi dibaca sebagai "Dibuka".

Rancangan awalnya:

- Psikotes: "dibuka" = data diri sudah diisi (`candidateId` terisi, sudah ada).
- `/s/`: Terkirim → Dijawab (tanda "mulai mengisi" belum dibangun).
- Lencana per baris: Belum dikirim · Terkirim · Dibuka · Mengerjakan · Selesai ·
  Kedaluwarsa + kanal Email/WA. Disusun agar alur gabung nanti cukup menambah keadaan
  "Psikotes selesai · tes teknis belum".
- Migrasi: tidak ada. Pengunci: `cek:tahap` (keadaan per kombinasi).

## Tahap 3 — keputusan di Tinjau hasil + aksi massal tab Psikotes (9g) — **SELESAI**

Dibangun: `keputusanHasilTes()` (`tidak-lolos.ts`, `cek:tahap`) dipakai tombol Tinjau hasil,
aksi massal, dan route `DECIDE`; Tinjau hasil "Pindahkan ke …" · Cadangkan · Tidak lolos
dengan sebab tertulis; massal tab Psikotes "Pindahkan ke tahap berikutnya…" · "Cadangkan…"
· "Tidak lolos…" (yang tidak memenuhi syarat dilewati beserta sebabnya, Tidak lolos tetap
lewat konfirmasi akhir); `DECIDE REJECTED` menolak yang sedang mengerjakan.

Rancangan awalnya:

- Kaki Tinjau hasil: Pindahkan ke Interview · Cadangkan · Tidak lolos (konfirmasi akhir
  yang sudah ada). Aksi massal yang sama, dengan "dilewati" (sedang mengerjakan; belum
  ada tes selesai).
- Satu aturan untuk layar, massal, dan server (pola `tidak-lolos.ts`).
- Aturan 9g untuk alur lama: keputusan setelah ada tes yang selesai; sedang mengerjakan →
  terkunci. Untuk alur gabung (Tahap 7) aturannya lebih ketat: setelah psikotes DAN tes
  teknis selesai, kecuali link kedaluwarsa (Tidak lolos · Cadangkan · Perpanjang) dan
  Mengundurkan diri — disiapkan di fungsi yang sama.
- Migrasi: tidak ada. Pengunci: `cek:tahap`.

## Tahap 4 — buang Buka sesi · Lihat link tes · Buat link baru dari tab (9h butir 2) — **SELESAI**

Dibuang dari `TINDAKAN_TAB` tab Psikotes (Buka sesi, Lihat link tes, Buat link baru) dan Tes
teknis (Buka sesi); `cek:tahap` menguncinya. Server (`LIHAT_LINK`, `RELINK`) dan halaman sesi
tetap; tab Interview dan sesudahnya tetap punya "Buka sesi".

Yang belum punya jalan lain di tab (dilaporkan 31 Oktober 2026, menunggu keputusan):
- **Mematikan link yang bocor / salah kirim** (dulu "Buat link baru"). Kirim ulang undangan
  dan Perpanjang link memakai link yang sama.
- **Riwayat tindakan sesi** (siapa membuka link, perpanjang, keputusan) — hanya terbaca di
  halaman sesi.
- **Hitung ulang satu hasil** (admin) — di halaman hasil, yang dulu dicapai lewat halaman
  sesi.
- **Aktifkan kembali sesi yang dibatalkan** — tab Tidak lolos masih punya "Buka sesi".

Rancangan awalnya:

- Hanya dari layar tab Psikotes (& Tes teknis). Kode server tetap. Sesudah Tahap 0 dan 3
  teruji (9h jawaban 8), dan Perpanjang link (Tahap 1) sudah menggantikan Lihat link.

## Tahap 4b — pengganti yang tertinggal dari Tahap 4 (9i butir 9–11, 31 Oktober 2026) — **SELESAI**

> **Dibangun 31 Oktober 2026** (typecheck, `cek:sesi`, `cek:tahap`). Ganti link = aksi
> baru `GANTI_LINK` (RELINK + admin + alasan, link baru selalu dikembalikan untuk Salin);
> RELINK lama tidak diubah. Riwayat = route baca `GET …/sessions/[id]/riwayat`, disusun
> `riwayat-sesi.ts`, bagian tertutup yang dimuat saat dibuka; hanya kalau lamaran punya sesi.
> Hitung ulang = tautan ke `/hrd/results/[id]` di bilah tab tes, dibuka di tab baru.

Tahap kecil tersendiri, sesudah Tahap 5 (memakai Detail kandidat yang sudah ada):

- **Ganti link** di Detail kandidat — khusus admin (`getApiAdminUser()`), alasan wajib,
  konfirmasi dulu ("kandidat harus dikirimi link baru"). Memakai jalur server `RELINK`
  yang sudah ada (`reissueSessionLink()`: link lama mati, `linkBaruSejak` menyala); alasan
  dan pelaku masuk `review_logs`. Sesudahnya: link baru + Salin + pilihan kirim ulang
  (jendela kirim link baru yang sudah ada). Link psikotes; link gabungan ikut setelah
  Tahap 6.
- **Riwayat** di Detail kandidat — `review_logs` sesi + `catatan_pengaturan`
  `PERPANJANG_LINK`: siapa membuka link, memperpanjang, memutuskan, kapan. Semua HRD.
- **Hitung ulang satu hasil** — tautan di Tinjau hasil, hanya untuk admin, ke halaman hasil
  `/hrd/results/[id]` yang sudah ada (pengecualian sadar atas "tanpa tautan keluar").
- Pengunci: `cek:sesi` (Ganti link khusus admin, alasan wajib), `cek:tahap` (tautan
  hanya admin).

## Tahap 5 — konsistensi mapping (9i jawaban benturan 6, keputusan C) — **SELESAI**

> **Dibangun 31 Oktober 2026** (diuji lewat kode: typecheck, `cek:lowongan`, `cek:screening`,
> `cek:sesi`; spek lama `03-perubahan` & `m2a/01-riwayat` disesuaikan, belum dijalankan).
> Pilihan pelaksanaan — **disetujui HRD 31 Oktober 2026** (9i butir 12–15):
> - **"Sudah menerima link"** = `jumlahPenerimaLink()` (`kunci-paket-db.ts`): sesi bukan
>   simulasi yang punya tes, **ditambah** tautan tes teknis milik lamaran tanpa sesi
>   (lowongan tanpa psikotes) — supaya lowongan tes-teknis-saja ikut terkunci.
> - **Darurat satu kali simpan** dikerjakan sebagai isian `darurat: { alasan }` di
>   permintaan simpan itu sendiri (PAKET / SCREENING / dokumen), bukan catatan yang
>   "belum terpakai": kuncinya dihitung ulang dari data setiap kali, jadi sesudah
>   tersimpan lowongan/dokumen terkunci lagi. Tetap tanpa migrasi. Jejaknya
>   `catatan_pengaturan` jenis `BUKA_KUNCI_PAKET` (sasaran `lowongan:<id>` atau
>   `dokumen:<akar>`; sebelum → sesudah + alasan), di transaksi yang sama.
> - **Dokumen terkunci** = dokumen tes teknis yang **dipasang** di lowongan terkunci.
>   Ditolak: "Simpan sebagai versi baru", Terbitkan yang memberlakukan, dan "Pakai" versi
>   lama (route lama `form/[id]`, tanpa jalan darurat — lewat penyunting). Simpan draf
>   tetap boleh. Terbitkan TANPA memberlakukan juga tetap boleh (tidak dikirim ke siapa pun).
> - **Gandakan dokumen**: menu ⋯ di daftar Dokumen (tes teknis) dan kotak kunci di
>   penyunting; salinan dari versi berlaku jadi dokumen baru berupa draf
>   ("Salinan — <judul>").
> - **Ringkasan link pertama** (6a) hanya di jendela kirim **psikotes**: lowongan tanpa
>   psikotes (tes teknis saja) dikirim dari tab Tes teknis lewat jalur lama, yang
>   berganti di Tahap 8.
> - **Label versi paket** di kepala Tinjau hasil: nama tes per attempt (awalan "Tes"
>   dibuang) + form dari tautan tes teknis TERAKHIR yang diterbitkan.

Sebelum alur gabung: dengan paket terkunci, alur gabung tidak perlu menangani "paket
berubah di tengah jalan" sama sekali.

- **C7 lebih dulu**: Sesuaikan tes disembunyikan untuk HRD biasa; **khusus admin**, hanya
  kandidat yang **belum mulai**, **alasan wajib**, tercatat. Server memeriksa peran dari
  guard (`getApiAdminUser()`), bukan dari layar.
- **6b + C1**: paket psikotes & tes teknis di Rincian lowongan terkunci begitu lowongan
  punya ≥1 sesi tes **dibuat** (bukan simulasi) — **selamanya**, apa pun nasib kandidatnya.
  Keterangan "Dikunci karena N kandidat sudah menerima link." Server menolak `PAKET` &
  bagian tes teknis `SCREENING` (409). **C2**: prescreening, SoW, data diri, user tidak
  dikunci.
- **6c**: dokumen tes teknis yang dipasang lowongan terkunci tidak bisa "Simpan sebagai
  versi baru" / Terbitkan (`simpanDokumen()` dan route lama `form/[id]`).
- **C3 "Gandakan dokumen"** untuk dokumen tes teknis: salinan jadi keluarga dokumen baru
  (draf), bebas disunting dan dipasang ke lowongan yang belum terkunci.
- **6d + C5**: jalan darurat admin — alasan wajib, tercatat di `catatan_pengaturan`,
  membuka kunci untuk **satu kali simpan** lalu terkunci lagi; hanya pengiriman
  berikutnya memakai isi baru.
- **C4 label versi** di Tinjau hasil, dari isi yang dibekukan — nama tes per attempt +
  judul & versi form ujian yang dibekukan tautannya, mis. "PAPI · DISC · CFIT + Tes teknis
  'Excel dasar' v2". Tanpa migrasi.
- **6a**: ringkasan paket + "Setelah link pertama terkirim, isian ini dikunci." di jendela
  kirim link pertama lowongan.
- ~~6e "Gandakan lowongan"~~ — **ditunda (C6)**: nama lowongan dihitung dari jenjang +
  posisi dan sekaligus kunci pencocokan subjek email; menunggu keputusan bentuknya.
- Migrasi: tidak ada (penguncian dihitung dari data; "satu kali simpan" dibaca dari
  catatan darurat terakhir yang belum terpakai). Pengunci: `cek:lowongan` (lowongan
  terkunci/tidak; darurat admin sekali pakai), `cek:screening` (dokumen terkunci,
  gandakan dokumen), `cek:sesi` (Sesuaikan tes khusus admin).

## Tahap 6 — alur gabung: data & server (9i butir 1–4, 10) — **SELESAI**

> **Dibangun 31 Oktober 2026** (typecheck, `cek:sesi`, `cek:tahap`, `cek:screening`,
> `cek:lowongan`; migrasi `20261111090000_alur_gabung` sudah di STAGING). Keputusan HRD 9i
> butir 16–20. Pilihan pelaksanaan:
> - **Sesi gabung baru COMPLETED kalau psikotes DAN tes teknis selesai** (`sesiSelesai()`
>   di `alur-gabung.ts`) — supaya kandidat masih bisa membuka link yang sama untuk tes
>   teknis. Riwayat `selesai` ditulis saat itu (satu tahap, 9i butir 11).
> - Masa berlaku tes teknis DISAMAKAN dengan sesi di setiap penulisnya (Perpanjang link,
>   Buka kembali, Perpanjang +N, undangan terkirim); gerbangnya membaca masa berlaku sesi.
> - Halaman tes teknis memakai `FormScreeningKandidat` mode `tesTeknis` (tanpa isian baku,
>   simpan sementara otomatis 2,5 detik setelah ketikan terakhir). Skema isian & pembaca
>   isian sementara dipindah ke `src/lib/` supaya `/s/` dan tes teknis satu sumber.
> - **Benturan tambahan** yang ditemukan saat membangun: sesudah "Pindahkan ke Interview",
>   tautan tes teknis yang sudah dijawab akan menarik kandidat ke tab Tes teknis lama —
>   `SesiUntukTahap.alur` jadi wajib dan `tahap.ts` melewati tahap itu untuk sesi GABUNG.
> - **Batalkan cadangan** kini juga muncul untuk cadangan keputusan sesi (Cadangkan di
>   Tinjau hasil / massal); sebelumnya hanya dari halaman sesi.
> - Tab Tes teknis: tombol jadi "Kirim link tes teknis" (sesi GABUNG lewat jendela kirim
>   link); template naskahnya masih undangan psikotes sampai Tahap 8.
> - Spek lama yang menerbitkan tautan ujian terpisah (`uji/e2e/alur-lengkap.ts`,
>   `uji/screenshot/isi-data.ts`) belum disesuaikan — ikut pengujian akhir.

Migrasi `2026111109xxxx_alur_gabung` (hanya menambah, nama sesudah `20261110090000`):
- `test_sessions.alur` TEXT NULL — `'GABUNG'` untuk sesi alur baru. Tetap perlu walau masa
  peralihan tidak dibangun: **sesi tanpa tes** sekarang berarti "langsung interview"
  (`tahap.ts:836`), sedangkan lowongan tanpa psikotes + dengan tes teknis (9i butir 4)
  juga berupa sesi tanpa tes. NULL = sesi lama (sudah lewat tahap tes saat rilis, hanya
  dibaca).
- `screening_submissions.test_session_id` TEXT NULL, FK `SET NULL`, berindeks — tautan
  ujian milik sesi gabung.
- Tidak ada tabel baru → tidak ada RLS baru.

Server:
- Penerbitan link (`terbitkanLinkTes()` / `createTestSession()`): kalau lowongan memakai
  tes teknis, tautan ujian dibuat di **transaksi yang sama**, `testSessionId` terisi,
  **tanpa token**, `expiresAt` = milik sesi. Lowongan tanpa psikotes: sesi tanpa tes
  bertanda `GABUNG` + tautan ujian. Lowongan tanpa keduanya: tetap langsung Interview.
- Jalan memproses alur lama **dihapus dari layar**: "Kirim tautan ujian" di tab Tes teknis,
  penerbitan tautan ujian bertoken. Server tidak menerbitkan tautan ujian bertoken lagi.
- Halaman `/t/[token]/tes-teknis` + route jawaban kandidat: sesi sah, data diri sudah,
  **semua attempt selesai** (`isAttemptFinished`, termasuk waktu habis), tautan belum
  dijawab, masa berlaku sesi. Isian baku diisi server dari data diri — tidak ditanyakan.
  Waktu satu tes psikotes habis = tes itu selesai (jawaban apa adanya); masa berlaku link
  habis = keduanya terkunci (9i jawaban 3). Penyimpanan memakai pemeriksa jawaban yang
  sama (`periksaIsianKandidat()`), satu kali kirim.
- Perpanjang link (Tahap 1) untuk sesi `GABUNG` memajukan tautan ujiannya di transaksi yang
  sama.
- Sesuaikan tes tidak menyentuh tautan ujian (sudah begitu; dikunci `cek:sesi`).
- **Cadangan dari tahap tes ditarik kembali** (9i butir 6): "Batalkan cadangan" pada sesi
  lama (`alur` NULL) menandainya `GABUNG`. Tes teknis belum dikerjakan → tautan ujian
  tanpa token dibuat dan dikaitkan ke sesi lama (masa berlaku = sesi; kedaluwarsa →
  Perpanjang link). Tes teknis lama sudah dijawab → tautan lamanya dikaitkan ke sesi.
  Psikotes tidak diulang; lencana dihitung dari keadaan sebenarnya ("Psikotes selesai, tes
  teknis belum", "Selesai"). Hasil lama tetap terbaca. Pengunci `cek:tahap`.

Pengunci: `cek:sesi` (kunci tes teknis: semua kombinasi status attempt), `cek:screening`
(isian baku dari data diri), `cek:tahap` (sesi tanpa tes bertanda GABUNG ≠ interview
langsung).

## Tahap 7 — tab, keadaan, Tinjau hasil, keputusan untuk alur gabung (9i butir 5–7) — **SELESAI**

> **Dibangun 31 Oktober 2026** (typecheck, `cek:tahap` 426). Pilihan pelaksanaan:
> - Lencana dihitung SERVER (`lencanaPsikotesLamaran()` di `lencana-tes.ts`) untuk baris
>   DAN chip (`?lencana=`, dipotong sebelum dibagi per halaman); `SesiUntukTahap.dataDiri`
>   wajib. Chip tab ini tidak lagi memakai keadaan baris.
> - Tab `TES_TEKNIS` tetap ada sebagai "Tes teknis (alur lama)", digambar hanya selama ada
>   isinya (bukan dibuang): data lama tetap terbaca kalau suatu hari ada isinya.
> - Server ikut menjaga: `setHiringDecision()` menolak Pindahkan sesi gabung sebelum
>   psikotes & tes teknis selesai, dan menerima Cadangkan / Tidak lolos sesi gabung yang
>   kedaluwarsa tanpa tes selesai. "Pindahkan ke Interview" mencatat tes teknisnya
>   `LANJUT` di transaksi yang sama (riwayat tetap satu baris `diputuskan`).
> - Tinjau hasil: tab "Tes teknis" sesi gabung di belakang tab psikotes, selalu ada (lencana
>   "belum dijawab" + keterangan). Tab sesi lama kini juga bernama "Tes teknis".
> - Matriks `cek:tahap`: psikotes belum/mengerjakan/selesai × tes teknis belum/dijawab ×
>   link hidup/kedaluwarsa (12) untuk Pindahkan, Cadangkan, Tidak lolos — lewat
>   `dasarTidakLolos()` yang sama dengan layar; sesi lama tetap aturan Tahap 3.

- Tab kunci `PSIKOTES` berlabel "Psikotes & Tes teknis"; sesi `GABUNG` tidak pernah
  masuk `TES_TEKNIS`. Tab `TES_TEKNIS` tidak lagi digambar (tidak ada kandidat alur lama
  saat rilis); kuncinya tetap ada supaya data lama terbaca.
- "Pindahkan ke Interview" = keputusan sesi `INTERVIEW` **dan** tautan ujian `LANJUT`
  dalam satu transaksi (riwayat satu baris). Cadangkan / Tidak lolos = jalur sesi.
- **Aturan keputusan tab gabungan WAJIB mengikuti 9i butir 2 (jawaban benturan 2), BUKAN
  aturan Tahap 3 alur lama** (keputusan 31 Oktober 2026). `keputusanHasilTes()` diberi cabang
  alur gabung (sesi `alur = GABUNG`):
  - **Pindahkan ke Interview** hanya jika psikotes **DAN** tes teknis selesai.
  - **Link kedaluwarsa sebelum selesai**: hanya **Tidak lolos**, **Cadangkan**, atau
    **Perpanjang link** — **Cadangkan boleh walau belum ada tes yang selesai**; Pindahkan
    tidak boleh.
  - **Sedang mengerjakan** (psikotes atau tes teknis, link hidup): dikunci.
  - **Mengundurkan diri**: kapan saja.
  - Massal: yang belum memenuhi syarat dilewati beserta alasannya.
  - Perlu disesuaikan bersama: `setHiringDecision()` sekarang menolak keputusan apa pun
    sebelum ada tes yang selesai — untuk "Cadangkan saat kedaluwarsa tanpa tes selesai"
    syarat itu dilonggarkan khusus sesi `GABUNG` yang kedaluwarsa.
  - **Pengunci `cek:tahap` ditambah saat dibangun**: kombinasi psikotes selesai/belum ×
    tes teknis dijawab/belum × link hidup/kedaluwarsa × sedang mengerjakan, untuk
    Pindahkan, Cadangkan, Tidak lolos; dan bahwa sesi alur lama tetap memakai aturan
    Tahap 3.
- Tinjau hasil: tab tes teknis sudah ada; ditambah keadaan "terkunci / belum dijawab" dan
  label versi paket (Tahap 5).
- Lencana: Belum dikirim · Terkirim · Dibuka (data diri sudah diisi) · Mengerjakan
  psikotes · Psikotes selesai, tes teknis belum · Selesai · Kedaluwarsa (9i jawaban 7).
- **Chip penyaring tab "Psikotes & Tes teknis" disesuaikan dengan lencana di atas**
  (keputusan 31 Oktober 2026 — sengaja tidak diubah di Tahap 2). Sekarang chip Psikotes
  masih memakai kelompok lama ("Menunggu / mengerjakan" untuk Terkirim, Dibuka, dan
  Mengerjakan sekaligus).
- Pengunci: `cek:tahap` (tab & keadaan alur gabung; sesi lama yang sudah lewat tahap tes
  tetap jatuh ke tab yang sama).

## Tahap 8 — template gabungan & pengiriman (9i butir 9, jawaban 4)

- Satu template gabungan per saluran, isinya menyesuaikan lowongan (psikotes saja, tes
  teknis saja, keduanya) — mis. penanda atau bagian bersyarat. Template "Tes teknis" lama
  tidak dipakai mengirim lagi (data lama tetap terbaca).
- Pemeriksa kalimat (`periksaTemplateKiriman()`) tetap; `cek:undangan`, `cek:whatsapp`
  menambah kasus template gabungan.
- Kirim ulang undangan, Surat belum terkirim, antrean WA: satu link.

> **DIBANGUN 31 Oktober 2026** (commit `7c0808d`, `f6d3b0d`):
> - Template gabungan = template undangan psikotes yang SUDAH ADA (kunci `PSIKOTES`,
>   label "Undangan psikotes & tes teknis"), ditambah penanda **`{{isi_tes}}`** — hanya
>   di jenis ini — yang diisi SERVER: "tes psikotes", "tes teknis", atau "tes psikotes
>   dan tes teknis" (`isiTesUntuk()`). Link pertama membaca paket lowongan, link baru /
>   Kirim ulang / Surat belum terkirim membaca isi SESINYA (`isi-tes-db.ts`).
> - Naskah bawaan memakai `{{isi_tes}}`; untuk "psikotes saja" bunyinya sama persis
>   dengan naskah lama (`cek:undangan`). Template tanpa `{{isi_tes}}` boleh disimpan,
>   tapi diperingatkan.
> - **Template tersimpan lama tidak diubah.** Yang tersimpan tanpa `{{isi_tes}}` tetap
>   berbunyi apa adanya ("lolos ke tahap tes psikotes") untuk ketiga kombinasi sampai
>   HRD menyisipkan penandanya.
> - Template "Tes teknis" (`UJIAN`) **tetap dipakai, hanya untuk alur lama** (tautan
>   `/s/` dari tab "Tes teknis (alur lama)") — menyimpang dari kalimat rencana "tidak
>   dipakai mengirim lagi", karena sesi alur lama masih bisa dikirimi sampai syarat
>   merge terpenuhi. Di Template pesan ia berlabel "Tes teknis (alur lama)".
> - Template pesan: pratinjau punya pemilih tiga kombinasi lowongan. Jendela kirim
>   menyebut bunyi `{{isi_tes}}` per lowongan; ringkasan "isian ini dikunci" sebelum
>   link pertama juga untuk lowongan tes teknis saja (jalurnya memang jenis PSIKOTES).
> - Galat lama ikut dibetulkan: kirim ulang dari Surat belum terkirim mengirim
>   `pesan` alih-alih `teks`, jadi teks yang ditinjau HRD tidak pernah dipakai.
> - **Belum diputuskan HRD** (dilaporkan, tidak dipilih sendiri): kalimat "Tautan
>   berlaku sampai 24 jam kedepan" dan "waktunya berjalan sejak Anda menekan tombol
>   Mulai" ikut terkirim untuk lowongan tes teknis saja, yang tidak dihitung waktunya.

## Tahap 9 — kirim ke user: izin gabung & tes teknis dibekukan (9i butir 8, keputusan B)

- Izin langsung digabung (produksi 30 Okt: 0 user bercentang berbeda): satu centang
  "Terima hasil tes" (psikotes + tes teknis); prescreening tetap. Bentuk kolomnya
  diputuskan saat dibangun (mis. `terima_psikotes` jadi izin gabungan dan `terima_ujian`
  selalu disamakan, tanpa migrasi). Ulangi `scripts/hitung-izin-hasil.ts` sebelum rilis.
- Tautan `/u` lama tetap berisi yang dulu dikirim; tes teknis tampil setelah dikirim lagi.
- Dibekukan: jawaban tes teknis tidak bisa diubah sesudah dikirim kandidat, jadi
  "membekukan" cukup berarti **`/u` hanya menampilkan tes teknis yang dijawab
  (`agreed_at`) sebelum kiriman terakhir** — sama dengan aturan psikotes "yang selesai
  sesudah kiriman terakhir belum tampil". Kemungkinan tanpa tabel baru.
- K1: mencabut izin gabungan menyempitkan kedua bagian.
- Pengunci: `cek:hasil-user`.

> **DIBANGUN 31 Oktober 2026** (tanpa migrasi):
> - Satu centang **"Hasil tes (psikotes & tes teknis)"** di Rincian lowongan; prescreening
>   tetap sendiri. Kolom `terima_psikotes` & `terima_ujian` tetap ada dan SELALU ditulis
>   sama (`satukanTerima()` di route lowongan & `aturUserPeminta()`). Kalau tetap ada data
>   yang berbeda, dibaca **tidak menerima** (`terimaHasilTes()` = keduanya) — arah aman.
> - Panel kirim per kandidat: centang "Prescreening" · "Hasil tes" (`kelompokBagian()`);
>   server menyatukan pilihan (`satukanBagianTes()`) — psikotes atau tes teknis dipilih =
>   keduanya diizinkan, lalu dipotong ke yang tersedia.
> - K1: mencabut "Hasil tes" menyempitkan psikotes DAN tes teknis sekaligus.
> - Tes teknis dibekukan: di tautan `/u` beku hanya yang dijawab (`agreed_at`) sebelum
>   kiriman terakhir (`ujianTampilDiTautan()`); tautan lama yang belum beku tetap terkini.
>   Sepakat dengan `bagianSudahSampai()` — tes teknis sesudah kiriman terhitung "baru".
> - Pengunci: `cek:hasil-user` (146/0). Ulangi `scripts/hitung-izin-hasil.ts` sebelum rilis.

## Tahap 10 — waktu per tahap, riwayat, konsistensi (9i butir 11)

- `durasi-tahap.ts`: sesi `GABUNG` diukur satu tahap "Psikotes & Tes teknis"; data lama
  tetap dua bagian. `cek:durasi`.
- `cek:konsistensi`: tautan ujian bersesi punya masa berlaku = sesinya; sesi `GABUNG`
  tidak pernah punya tautan ujian bertoken; tautan ujian bersesi milik lamaran yang
  sama dengan sesinya.

> **DIBANGUN 31 Oktober 2026**:
> - Sesi gabung memakai bagian Psikotes yang sudah ada, karena `selesai` ditulis saat
>   psikotes DAN tes teknis selesai. Tahapnya berlabel "Psikotes & Tes teknis"; baris
>   "Tes teknis (alur lama)" hanya berisi data lama.
> - Lowongan tes teknis saja tidak pernah punya baris `mulai`: bagian baru
>   `PSIKOTES_TEKNIS_SAJA` ("Link terbit → tes teknis dikirim (tanpa psikotes)"), dua
>   bagian psikotes biasa dilewati. Ditentukan dari SESInya (`sesiTesTeknisSaja()`),
>   bukan ditebak dari riwayat — sesi lama (alur NULL) selalu aturan lama.
> - Riwayat jalur baru tidak perlu baris baru: link_terbit · mulai · selesai ·
>   diputuskan sudah ditulis jalur gabung (Tahap 6–7).
> - `cek:konsistensi` bagian 13 (4 pemeriksaan); staging 31 Okt: bersih (13 sesi gabung).
> - Banding staging (baca saja, 77 lamaran berriwayat): selang & ringkasan "Waktu per
>   tahap" aturan lama vs baru IDENTIK — tidak ada angka data lama yang berubah.
> - `cek:durasi` 49/0.

~~Tahap "versi mapping" (9h butir 8)~~ — dihapus (9i jawaban benturan 6g): diganti Tahap 5.

## Strategi rilis (keputusan A — menggantikan "Masa peralihan")

- Masa peralihan (lencana "alur lama", tab "Tes teknis (alur lama)", dua alur bersamaan)
  **tidak dibangun**.
- **Syarat merge**: `npx tsx scripts/pra-rilis-9i.ts` ke produksi — semua butir PENGHALANG
  **0**. Butirnya: tab Psikotes; tab Tes teknis; link psikotes dibuat, belum selesai, masih
  berlaku; tautan tes teknis `/s/` masih bisa dibuka; jawaban tes teknis belum diputuskan;
  antrean WA psikotes/tes teknis belum dibuka. INFO: link belum selesai di tab lain;
  Cadangan dari tahap tes; Mengundurkan diri dari tahap tes; Tidak lolos dari tahap tes.
- **Jeda pengiriman link psikotes** menjelang rilis, dijadwalkan bersama HRD: paling
  sedikit masa berlaku link (7 hari) + waktu meninjau hasil.
- Sudah dibangun untuk keadaan sesudah rilis: "Buka lagi" dihapus di semua tahap (Tidak
  lolos final); "Batalkan mengundurkan diri" ditutup untuk yang mundur dari tahap tes;
  "Perpanjang masa berlaku" di halaman sesi dihapus dari layar.
- **Cadangan dari tahap tes ditarik kembali** (9i butir 6, 31 Okt 2026) — pilihan (a):
  sesi lama dilanjutkan dengan alur baru. Dibangun di Tahap 6.
- Migrasi tetap **dipasang lebih dulu** (produksi & staging), kode menyusul.

## Dibereskan setelah rilis — kode mati

- **"Cabut" dan "Ubah keputusan" di halaman sesi** (`DecisionPanel.tsx`, aksi `DECIDE` dengan
  `decision: null` / keputusan lain). Ditelusuri 31 Oktober 2026 atas permintaan pemilik:
  keduanya hanya tampil kalau sesi **sudah punya keputusan** DAN lamarannya di tab
  **Psikotes** atau **Tes teknis** (`TAB_BOLEH_PUTUSKAN`, BUG-006). Sesudah rilis keadaan itu
  tidak terjadi lagi:
  - alur gabung: setiap keputusan memindahkan kandidat keluar dari tab Psikotes & Tes teknis
    (Interview · Cadangan · Tidak lolos), dan "Batalkan cadangan" mengosongkan keputusannya
    (`screening-link.ts`, sesi dilanjutkan sebagai GABUNG);
  - alur lama: satu-satunya keadaan yang memenuhi = "lanjut interview" sementara tes teknis
    belum dijawab → tab "Tes teknis (alur lama)"; strategi rilis A mensyaratkan tab itu
    kosong (`pra-rilis-9i.ts`);
  - tab Psikotes & Tes teknis maupun Tes teknis (alur lama) **tidak** menautkan ke halaman
    sesi (`BUKA_SESI` tidak ada di `TINDAKAN_TAB`-nya), jadi yang tersisa hanya alamat
    yang diketik tangan.
- **Jangan dihapus sebelum rilis.** Setelah rilis dan `pra-rilis-9i` produksi bersih, buang
  kedua tombol beserta jendela "Cabut keputusan?"-nya, ATAU putuskan ulang bersama HRD
  apakah koreksi keputusan perlu jalan sendiri (misalnya khusus admin, beralasan). Cabang
  `decision === null` di `setHiringDecision()` (mengosongkan keputusan tes teknis sesi
  GABUNG) dipakai juga pemanggil lain — periksa dulu sebelum dibuang.
- Spek `uji/peringatan/01-penegasan.spec.ts` sudah memeriksa bahwa Cabut TIDAK tampil
  sesudah kandidat pindah ke Interview; jendela penegasannya sendiri tidak teruji lagi.

## Data lama

- Tidak ada baris yang diubah oleh migrasi. Sesi lama = `alur` NULL; tautan ujian lama
  tetap bertoken dan terbaca.
- Tinjau hasil, halaman sesi, `/u`, riwayat, waktu per tahap tetap membaca data lama.
- Tautan `/u` lama: tetap berisi yang dulu dikirim; tes teknis tampil setelah HRD
  mengirim lagi (Tahap 9).
