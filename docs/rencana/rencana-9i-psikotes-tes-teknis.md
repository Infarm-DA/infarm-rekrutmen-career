# Rencana 9i — psikotes + tes teknis satu link (pilihan B), digabung dengan sisa 9h

Disusun 30 Oktober 2026, **belum dibangun**. Keputusan: `docs/keputusan-alur-ui-2026-10.md`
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

## Tahap 0 — perbaikan "lolos tes teknis → Interview" (9i butir 13), alur lama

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

## Tahap 1 — Perpanjang link (9h butir 1)

- Menggantikan "Buka kembali" untuk sesi tes dan tautan `/s/` (prescreening aplikasi,
  ujian). Tanggal + jam WIB (bawaan 23.59), tidak boleh lampau, alasan opsional; siapa,
  kapan, tenggat lama → baru dicatat (`review_logs` / `catatan_pengaturan`, tanpa tabel
  baru). Link sama; ditampilkan dengan Salin, dan pembukaannya dicatat.
- Aturan murni di `sesi-buka.ts` / `tautan-buka.ts` diganti satu pemeriksa tenggat;
  `cek:sesi`, `cek:screening` diperbarui (akhir-hari dicabut).
- Disiapkan untuk 9i: fungsi yang sama menerima "sesi + tautan ujian yang terkait" dan
  memajukan keduanya dalam **satu transaksi** (dipakai mulai Tahap 5).
- Migrasi: tidak ada.

## Tahap 2 — status "Dibuka" & lencana keadaan (9h butir 6, jawaban 4 & 9)

- Psikotes: "dibuka" = data diri sudah diisi (`candidateId` terisi, sudah ada).
- `/s/`: Terkirim → Dijawab (tanda "mulai mengisi" belum dibangun).
- Lencana per baris: Belum dikirim · Terkirim · Dibuka · Mengerjakan · Selesai ·
  Kedaluwarsa + kanal Email/WA. Disusun agar alur gabung nanti cukup menambah keadaan
  "Psikotes selesai · tes teknis belum".
- Migrasi: tidak ada. Pengunci: `cek:tahap` (keadaan per kombinasi).

## Tahap 3 — keputusan di Tinjau hasil + aksi massal tab Psikotes (9g)

- Kaki Tinjau hasil: Pindahkan ke Interview · Cadangkan · Tidak lolos (konfirmasi akhir
  yang sudah ada). Aksi massal yang sama, dengan "dilewati" (sedang mengerjakan; belum
  ada tes selesai).
- Satu aturan untuk layar, massal, dan server (pola `tidak-lolos.ts`).
- Migrasi: tidak ada. Pengunci: `cek:tahap`.

## Tahap 4 — buang Buka sesi · Lihat link tes · Buat link baru dari tab (9h butir 2)

- Hanya dari layar tab Psikotes (& Tes teknis). Kode server tetap. Sesudah Tahap 0 dan 3
  teruji (9h jawaban 8), dan Perpanjang link (Tahap 1) sudah menggantikan Lihat link.

## Tahap 5 — alur gabung: data & server (9i butir 1–4, 10, 12)

Migrasi `2026111109xxxx_alur_gabung` (hanya menambah, nama sesudah `20261110090000`):
- `test_sessions.alur` TEXT NULL — `'GABUNG'` untuk sesi alur baru; NULL = alur lama.
  Perlu penanda tersendiri karena **sesi tanpa tes** sekarang berarti "langsung
  interview" (`tahap.ts:836`), sedangkan lowongan tanpa psikotes + dengan tes teknis
  (9i butir 4) juga berupa sesi tanpa tes.
- `screening_submissions.test_session_id` TEXT NULL, FK `SET NULL`, berindeks — tautan
  ujian milik sesi gabung.
- Tidak ada tabel baru → tidak ada RLS baru.

Server:
- Penerbitan link (`terbitkanLinkTes()` / `createTestSession()`): kalau lowongan memakai
  tes teknis, tautan ujian dibuat di **transaksi yang sama**, `testSessionId` terisi,
  **tanpa token**, `expiresAt` = milik sesi. Lowongan tanpa psikotes: sesi tanpa tes
  bertanda `GABUNG` + tautan ujian. Lowongan tanpa keduanya: tetap langsung Interview.
- Gerbang `tabWajib TES_TEKNIS` (`screening-link.ts:342`) dilewati untuk jalur ini saja.
- Halaman `/t/[token]/tes-teknis` + route jawaban kandidat: sesi sah, data diri sudah,
  **semua attempt selesai** (`isAttemptFinished`, termasuk waktu habis), tautan belum
  dijawab, masa berlaku sesi. Isian baku diisi server dari data diri — tidak ditanyakan.
  Penyimpanan memakai pemeriksa jawaban yang sama (`periksaIsianKandidat()`), satu kali
  kirim (jawaban tidak bisa diubah, sama seperti sekarang).
- Sesuaikan tes tidak menyentuh tautan ujian (sudah begitu; dikunci `cek:sesi`).
- Kandidat alur lama: tidak disentuh (penanda NULL).

Pengunci: `cek:sesi` (kunci tes teknis: semua kombinasi status attempt), `cek:screening`
(isian baku dari data diri), `cek:tahap` (sesi tanpa tes bertanda GABUNG ≠ interview
langsung).

## Tahap 6 — tab, keadaan, Tinjau hasil, keputusan untuk alur gabung (9i butir 5–7)

- Tab kunci `PSIKOTES` berlabel "Psikotes & Tes teknis"; sesi `GABUNG` tidak pernah
  masuk `TES_TEKNIS`.
- Tab `TES_TEKNIS` tetap ada selama masih berisi kandidat alur lama (lihat "Masa
  peralihan").
- "Pindahkan ke Interview" untuk sesi gabung = keputusan sesi `INTERVIEW` **dan** tautan
  ujian `LANJUT` dalam satu transaksi (riwayat satu baris). Cadangkan / Tidak lolos =
  jalur sesi.
- Tinjau hasil: tab tes teknis sudah ada; ditambah keadaan "terkunci / belum dijawab".
- Pengunci: `cek:tahap` (tab & keadaan alur gabung; alur lama tidak berubah — seluruh
  kombinasi lama tetap jatuh ke tab yang sama).

## Tahap 7 — template gabungan & pengiriman (9i butir 9)

- Template gabungan per saluran (jenis kiriman yang dipakai undangan psikotes, bunyi
  disesuaikan); template "Tes teknis" tetap untuk kirim ulang alur lama.
- Pemeriksa kalimat (`periksaTemplateKiriman()`) tetap; `cek:undangan`, `cek:whatsapp`
  menambah kasus template gabungan.
- Kirim ulang undangan, Surat belum terkirim, antrean WA: satu link.

## Tahap 8 — kirim ke user: izin gabung & tes teknis dibekukan (9i butir 8)

**Menunggu keputusan aturan peralihan.**
- Izin: satu centang "Terima hasil tes" (psikotes + tes teknis); prescreening tetap.
  Bentuk kolomnya mengikuti aturan peralihan yang dipilih.
- Dibekukan: jawaban tes teknis tidak bisa diubah sesudah dikirim kandidat, jadi
  "membekukan" cukup berarti **`/u` hanya menampilkan tes teknis yang dijawab
  (`agreed_at`) sebelum kiriman terakhir** — sama dengan aturan psikotes "yang selesai
  sesudah kiriman terakhir belum tampil". Kemungkinan tanpa tabel baru.
- K1: mencabut izin gabungan menyempitkan kedua bagian.
- Pengunci: `cek:hasil-user`.

## Tahap 9 — waktu per tahap, riwayat, konsistensi (9i butir 11)

- `durasi-tahap.ts`: sesi `GABUNG` diukur satu tahap "Psikotes & Tes teknis"; data lama
  tetap dua bagian. `cek:durasi`.
- `cek:konsistensi`: tautan ujian bersesi punya masa berlaku = sesinya; sesi `GABUNG`
  tidak pernah punya tautan ujian bertoken; tautan ujian bersesi milik lamaran yang
  sama dengan sesinya.

## Tahap 10 — versi mapping (9h butir 8)

Sesudah alur gabung, karena versi mapping harus mencakup tes teknis juga (lihat benturan).

## Masa peralihan (9i butir 12)

| Kandidat | Tampil sebagai |
|---|---|
| Belum dikirimi link psikotes saat kode terbit | alur baru |
| Link psikotes alur lama sudah terbit (apa pun keadaannya) | alur lama: tab "Psikotes & Tes teknis" sampai keputusan psikotes, lalu tab **Tes teknis** (dua link) sampai keputusan tes teknis |
| Sudah di Tes teknis | tetap di tab Tes teknis, tombol Tahap 0 |

- Tab Tes teknis tampil **hanya selama berisi** kandidat; berlabel "Tes teknis (alur lama)".
- Baris alur lama di tab Psikotes & Tes teknis ditandai lencana kecil "alur lama".
- Ditentukan dari data (sesi `alur` NULL), bukan tanggal.

## Data lama

- Tidak ada baris yang diubah oleh migrasi. Sesi lama = NULL = alur lama; tautan ujian
  lama tetap bertoken dan tetap bisa dibuka lewat `/s/`.
- Riwayat dan waktu per tahap lama tidak dihitung ulang.
- Tautan `/u` lama: menunggu aturan peralihan (Tahap 8).
