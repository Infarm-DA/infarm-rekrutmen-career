# Prompt Claude Code — Progress rekrutmen (Inbox s.d. Psikotes) + UI baru

## Sebelum mulai (sekali saja)

1. Simpan `keputusan-alur-ui-2026-10.md` ke `docs/` di repo.
2. Ekstrak `mockup-progress-rekrutmen.zip` ke `docs/mockup/` sehingga berkasnya ada di
   `docs/mockup/progress-rekrutmen/`.
3. Commit keduanya lebih dulu, supaya setiap sesi Claude Code membaca acuan yang sama.
4. Tahap 5 (antrean email) ditunda; tidak perlu menunggu langganan Pro untuk tahap lain.

## Cara memakai

- **Satu tahap = satu sesi baru** Claude Code. Jangan gabungkan.
- Setiap prompt dimulai di **mode rencana**. Baca rencananya, setujui atau koreksi,
  baru biarkan ia menulis kode.
- Selesai satu tahap: cek di layar (`npm run dev`), bandingkan dengan mockup, commit,
  baru lanjut tahap berikutnya.
- Urutan: 1 → 2 → **Revisi A** → 3 → 4 → 6. **Tahap 5 ditunda** — pengiriman > 150 email per jam
  belum terjadi; batas 150 dari Tahap 3 sudah cukup sebagai pengaman.

---

## Tahap 1 — Fondasi UI (tanpa mengubah perilaku apa pun)

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md, terutama bagian 8 (Tampilan)
- docs/mockup/progress-rekrutmen/README.md lalu SEMUA berkas *.dc.html di folder itu
- CLAUDE.md bagian Tech stack, "Jendela mengambang", dan komponen di src/app/hrd/_ui/

Tujuan tahap ini: UI aplikasi mengikuti mockup — penataan, huruf (ukuran, tebal,
huruf besar/kecil, miring), dan palet warna — TANPA mengubah satu pun perilaku,
alur, kueri, atau route. Mockup adalah acuan visual yang mengikat; kalau ragu,
samakan dengan mockup, bukan dengan tampilan lama.

Yang dikerjakan:
1. Token di tailwind.config.ts: lengkapi skala brand-* dengan seluruh warna di
   bagian 8.2 (hijau utama, hover, hijau gelap, hijau muda, baris terpilih, latar,
   garis chip), tambah warna "soil" (#6b4e3d, hover #5a4133), dan pakai netral
   zinc. Setelah ini komponen tidak boleh memakai hex mentah — semuanya lewat token.
2. Huruf: tambah Geist sebagai huruf dasar, Montserrat tetap untuk judul & wordmark.
   WAJIB lewat next/font (self-hosted), bukan <link> ke Google — aturan lama
   "halaman tidak memanggil server luar" tetap berlaku. Periksa apakah Geist ada di
   next/font/google pada versi Next yang terpasang; kalau tidak, pakai paket `geist`
   resmi Vercel (next/font/local). Sebutkan pilihanmu di rencana.
3. Skala teks sesuai tabel 8.1, termasuk label bagian & kepala kolom HURUF BESAR
   dengan jarak huruf, dan judul berhuruf awal kapital saja.
4. Komponen bersama di src/app/hrd/_ui/ (nama berbahasa Indonesia, tanpa component
   library, tanpa pustaka ikon): Tombol (utama, sekunder, bahaya, bahaya bergaris,
   cadangan), Lencana (hijau, amber, merah, netral, cokelat), Chip saringan, Kartu,
   Tabel (kepala, baris, baris terpilih), BilahTindakanMassal, MenuBaris (⋯),
   SaklarSegmen, KotakPeringatan, Ikon SVG garis 2px. Sesuaikan yang SUDAH ADA
   (Modal.tsx, Tab.tsx/BilahTab, Rincian.tsx, KonfirmasiKirim) agar tampilannya sama
   dengan mockup — jangan membuat komponen kedua untuk hal yang sama.
5. Modal: kepala (judul Montserrat 18/700 + keterangan 12px + tombol ✕), isi, kaki
   berlatar #fafafa dengan keterangan di kiri dan tombol di kanan; tirai gelap tembus
   pandang. Pertahankan perilaku Modal yang ada (Esc, klik tirai, tinggiTetap, kartu
   putih disediakan Modal sendiri).
6. Bilah atas HRD sesuai mockup (wordmark "infarm" huruf kecil + label REKRUTMEN
   cokelat, menu pil, jam WIB, nama pengguna). Pertahankan JamSekarang apa adanya.
7. Ganti SEMUA warna Cadangan (sky) dengan cokelat tanah, di lencana dan tombol,
   di seluruh aplikasi. Tidak boleh ada biru tersisa di chrome.
8. Terapkan ke halaman Progress rekrutmen (bilah atas, judul, bilah tab, chip,
   tabel, bilah tindakan) dengan isi & perilaku yang SEKARANG — perubahan alur
   menyusul di Tahap 2.

Batasan:
- Jangan mengubah layout runner tes kandidat (Kraepelin, CFIT, DISC, PAPI, Belbin).
  Di sana hanya huruf dan warna yang boleh ikut berubah. Tata letak tombol PINDAH
  Kraepelin adalah bagian dari tesnya.
- Jangan menyentuh src/lib/scoring/ dan prisma/data/.
- Tidak ada kode yang tampil di layar kandidat boleh memanggil server luar.

Verifikasi: npm run typecheck, lalu matikan dev server sebelum npm run build
(lihat "Jebakan" di CLAUDE.md). Sebutkan layar mana saja yang berubah tampilannya
supaya saya bisa membandingkannya dengan mockup.

Terakhir: tambahkan bagian "UI mengikuti mockup Oktober 2026" di CLAUDE.md
(ringkas: token, huruf, komponen bersama, larangan hex mentah, larangan biru,
lokasi mockup), dan perbarui baris Tech stack untuk font & palet.
```

---

## Tahap 2 — Alur tab & pemetaan (Inbox → Lolos CV → Psikotes)

> **Sudah dijalankan dengan versi lama prompt ini?** Jangan ulangi — langsung jalankan
> **Revisi A** di bawah. Belum dijalankan? Jalankan Tahap 2 versi ini, lalu Revisi A.

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 1–5, 7, dan 10
- docs/mockup/progress-rekrutmen/: Main, Inbox-PindahLolosCV, LolosCV, Psikotes
- CLAUDE.md: "Corong rekrutmen", "Progress rekrutmen: tab mengikuti urutan proses"
  (termasuk catatan "sejak 29 Agustus tabnya SEBELAS"), "Tiga tautan yang berangkat
  terpisah", "Lolos CV → langsung INTERVIEW", "Pustaka naskah & form screening",
  "Ujian tulis", dan "TIDAK ADA LAGI BATAS PEMUATAN".

Keputusan ini MEMBALIK sebagian keputusan 29 Agustus dan 22 September 2026 —
daftarnya di bagian 10 dokumen keputusan. Itu disengaja dan sudah disetujui HRD.

Yang dikerjakan:
1. Label tab "Belum screening" → "Inbox". Kunci, enum, dan alamat tetap.
2. Prescreening sebagai jenis form tersendiri di tabel screening_forms yang SAMA
   (alasannya sama dengan ujian tulis: satu mesin versi, satu jalur pembekuan, satu
   pemeriksa jawaban). Usulkan penandanya di rencana — boolean `ujian` sekarang
   mungkin perlu jadi penanda peran; jelaskan dampaknya ke data lama.
3. (Dibatalkan revisi 20 Okt siang — JANGAN dikerjakan: kunci pilihan ganda.)
4. Pemetaan lowongan: slot prescreening + MODE-nya (lewat WhatsApp = bawaan, atau
   lewat aplikasi — lihat bagian 4.1), slot ujian/tes teknis, slot form data diri
   (tetap ikut undangan interview). Sesuaikan halaman Dokumen & Form seminimal
   mungkin supaya prescreening bisa disusun dan dipasang. Label "Naskah ketentuan"
   → "SoW" di layar HRD (cek:whatsapp & cek:undangan mengunci sebagian kalimat —
   perbarui pengujinya dengan sadar, jangan dilonggarkan diam-diam).
5. (Dibatalkan revisi 20 Okt siang — JANGAN dikerjakan: perubahan halaman /s/.)
6. tahap.ts / hitung-tab.ts: pola "pindah dulu, kirim di tab tujuan" (bagian 2):
   - keputusan prescreening "Lanjut" (mode apa pun) → tab Psikotes, keadaan
     "belum dikirim link";
   - lowongan tanpa prescreening → Lolos CV dilewati;
   - lowongan tanpa paket tes → Psikotes dilewati (menggantikan "Jadwalkan
     interview langsung"; sesi tanpa tes yang SUDAH ADA tetap terbaca benar);
   - selama belum ada yang dikirim, lewat-tidaknya dihitung dari pemetaan saat ini;
     begitu ada jejak pengiriman, jejak itu yang menentukan.
   Kalau perhitungan tab butuh info paket lowongan, ambil lewat kolom ringkas yang
   sama dengan bacaCorongRingkas — jangan memuat baris utuh. npm run cek:tahap
   wajib diperluas untuk semua kombinasi baru dan tetap membuktikan satu lamaran =
   tepat satu tab dan setiap tab bisa dicapai.
7. Keadaan per baris + chip saringan per keadaan berhitung (Lolos CV & Psikotes),
   dihitung server seperti angka tab.
8. Pop-up "Pindahkan ke Lolos CV" sesuai mockup: satu baris per kandidat, posisi
   WAJIB per kandidat (usulan dari subjek terisi & ditandai), nomor WA opsional,
   "Terapkan ke semua", kotak "Yang terjadi setelah disimpan" per kandidat. Satu
   komponen untuk tombol baris (1 kandidat) dan tindakan massal (banyak).
9. Tombol "Kirim link psikotes" pindah dari tab Lolos CV ke tab Psikotes.
   terbitkanLinkTes() MENOLAK di server kalau lowongan punya prescreening tapi
   keputusan prescreening "Lanjut" belum tercatat. SoW bukan syarat.
10. Mengundurkan diri bisa dicatat di setiap tahap (bukan cuma saat menolak
    penawaran) dan tercatat tahapnya. Kalau butuh nilai enum baru, taruh di EKOR
    daftar (aturan lama).

Data yang sudah berjalan: kandidat yang sudah punya sesi tes atau tautan screening
TIDAK boleh berpindah tab secara mengejutkan. Jelaskan di rencana bagaimana data
lama terbaca setelah perubahan, dan apa yang terjadi pada kandidat yang saat ini
berada di Lolos CV tanpa prescreening.

Tampilan mengikuti mockup dan komponen dari Tahap 1.

Verifikasi: typecheck, cek:tahap, cek:screening, cek:whatsapp, cek:undangan,
cek:masuk; build dengan dev server dimatikan. Lalu perbarui CLAUDE.md: tandai
bagian yang dibatalkan sebagai "tidak berlaku lagi" (gaya yang sama dengan catatan
lama di berkas itu) dan tulis entri baru bertanggal 20 Oktober 2026 beserta
alasannya.
```

---

## Revisi A — Prescreening lewat WhatsApp, SoW lewat Google Docs

Jalankan setelah Tahap 2, sebelum Tahap 3. Kalau Tahap 3 atau 4 ternyata sudah
dijalankan, prompt ini tetap berlaku — ia diminta menyesuaikan yang sudah ada.

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 2, 4 (seluruhnya — sudah direvisi),
  6, dan 10
- docs/mockup/progress-rekrutmen/: LolosCV.dc.html, LolosCV-KirimWA.dc.html, dan
  LolosCV-CatatKeputusan.dc.html (layar baru)
- Periksa dulu di kode apa saja yang SUDAH dibangun dari Tahap 2–4 untuk prescreening
  (jenis form prescreening, pemetaan, tautan /s/, kunci pilihan ganda, perubahan
  halaman /s/, pop-up Tinjau jawaban, jendela kirim, template). Sebutkan temuannya
  di awal rencana.

Keputusan HRD (20 Okt 2026 siang): prescreening dikirim sebagai TEKS WhatsApp dan
dijawab kandidat lewat WhatsApp — jawabannya TIDAK disimpan di aplikasi. SoW tetap
di Google Docs; tautannya ditulis HRD di template WA lowongan itu.

Prinsipnya: JANGAN MENGHAPUS apa pun yang sudah dibangun untuk prescreening lewat
aplikasi. Itu menjadi mode kedua yang tetap bisa dipilih ("lewat aplikasi"), hanya
tidak dikembangkan lebih jauh. Kalau ada pekerjaan dari prompt lama yang belum
dikerjakan (kunci pilihan ganda, jawaban tersimpan walau SoW ditolak), jangan
dikerjakan.

Yang dikerjakan:
1. Mode prescreening per lowongan: "lewat WhatsApp" (bawaan untuk lowongan baru DAN
   lama) atau "lewat aplikasi". Usulkan tempat menyimpannya seminimal mungkin
   (satu kolom di pemetaan lowongan), beserta migrasinya. Pilihannya di tempat
   prescreening dipasang ke lowongan.
2. Penyusun teks {{pertanyaan}} — fungsi MURNI, satu tempat, diuji lewat cek:*
   (perluas cek:screening atau buat cek baru): dari daftar soal prescreening lowongan
   menjadi teks WA bernomor; pilihan ganda ditulis dengan pilihan a/b/c/…; judul
   bagian tetap jadi judul dan tidak dinomori (pakai nomorPertanyaan() yang sudah
   ada, bukan penomoran kedua). Format WA sederhana (baris baru, tanpa HTML).
3. Template WA prescreening per lowongan dengan penanda {{nama}}, {{posisi}},
   {{pertanyaan}}. {{pertanyaan}} WAJIB; tidak ada {{link}}. Tautan SoW Google Docs
   ditulis HRD sebagai teks biasa di template — TIDAK ada kolom database baru untuk
   SoW. Kalau jendela kirim & template bersama (Tahap 3) sudah ada, tambahkan jenis
   kiriman ini ke sana; kalau belum, siapkan penyusun teks + aturan penandanya saja
   dan biarkan Tahap 3 yang memasang jendelanya.
4. Kirim prescreening mode WhatsApp: saluran WhatsApp SAJA, antrean manual (tidak
   pernah otomatis). Kandidat yang nomornya tidak terbaca tidak bisa masuk antrean
   dan diarahkan ke "Ubah data & posisi". Yang DICATAT hanya jam "WA dibuka" dan
   judul template; teks pesan dan jawaban TIDAK disimpan.
5. Keadaan baris di Lolos CV untuk mode WhatsApp: "Belum dikirim" · "Dikirim lewat
   WA, menunggu jawaban" (+ diam N hari). Chip: Semua · Belum dikirim · Menunggu
   jawaban WA. Tindakan baris: "Kirim prescreening" atau "Catat keputusan".
6. Pop-up "Catat keputusan" (satu kandidat), sesuai mockup LolosCV-CatatKeputusan:
   ringkasan (posisi, kapan WA dibuka, template yang dipakai), keterangan bahwa
   jawaban ada di WhatsApp, SoW: Setuju · Tidak setuju · Belum menjawab (keterangan
   saja, tidak mengunci apa pun), catatan singkat (wajib untuk Tidak lolos, tidak
   sampai ke kandidat), lalu Tidak lolos · Cadangan · Lanjut ke psikotes. Boleh juga
   dipakai untuk kandidat yang belum dikirimi lewat aplikasi (HRD mengirim dari
   ponselnya sendiri). Keputusannya disimpan di tempat yang sama dengan keputusan
   tinjauan prescreening yang sudah ada — satu tempat, supaya tahap.ts dan gerbang
   psikotes membaca satu sumber untuk kedua mode. Kalau itu menuntut baris
   ScreeningSubmission tanpa jawaban, jelaskan bentuknya di rencana.
7. Gerbang psikotes: terbitkanLinkTes() menolak kalau lowongan punya prescreening
   (mode apa pun) dan keputusan "Lanjut" belum tercatat. SoW BUKAN syarat lagi;
   lowongan tanpa prescreening → Lolos CV dilewati, apa pun SoW-nya.
8. Tab "Prescreening" di pop-up Tinjau hasil psikotes (kalau sudah ada): untuk mode
   WhatsApp tampilkan keputusan + siapa/kapan, status SoW, catatan, dan kalimat
   "jawaban ada di WhatsApp, tidak tercatat di aplikasi".
9. Pustaka "SoW" di aplikasi tidak dipakai mode WhatsApp dan TIDAK dihapus.

Data lama: kandidat yang sudah menerima tautan /s/ tetap terbaca sebagai mode
aplikasi sampai keputusannya dicatat. Jelaskan di rencana.

Tampilan mengikuti mockup dan komponen dari Tahap 1.

Verifikasi: typecheck, cek:tahap, cek:screening, cek:whatsapp; build dengan dev
server dimatikan. Perbarui CLAUDE.md: entri baru bertanggal 20 Oktober 2026 (siang)
dan tandai bagian yang dibatalkan sebagai "tidak berlaku lagi".
```

---

## Tahap 3 — Jendela kirim & template (email + WhatsApp)

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 6
- docs/mockup/progress-rekrutmen/: LolosCV-KirimEmail, LolosCV-KirimWA,
  Psikotes-KirimLink
- CLAUDE.md: "Pesan undangan ditinjau HRD sebelum dikirim", "Email & WhatsApp satu
  bunyi", "Penegasan sebelum surat berangkat", "Tombol buka WhatsApp",
  "Jendela Kirim link tes", "WhatsApp ke kandidat lewat TEMPLATE HRD", "Tindakan
  massal", dan bagian batas kirim hosting di "Jebakan".

Yang dikerjakan:
1. SATU komponen jendela kirim untuk 1 atau banyak kandidat, dipakai untuk:
   prescreening (mode WhatsApp: teks {{pertanyaan}}, WhatsApp saja — penyusunnya
   dari Revisi A; mode aplikasi: tautan /s/), link psikotes, dan penolakan. Tombol
   baris = 1 kandidat, centang = banyak; isinya sama.
2. Template per jenis kiriman × saluran × lowongan (tabel baru), dengan template
   UMUM sebagai cadangan untuk lowongan yang belum punya; jendela kirim menyebut
   "template umum" kalau itu yang dipakai. Banyak lowongan → tab per lowongan.
   Isi awal template umum disalin dari naskah yang SEKARANG dipakai aplikasi
   (naskahTesWa, naskahScreeningWa, surat penolakan) — jangan mengarang kalimat baru.
   Template WhatsApp interview yang sudah ada (wa_templates) TIDAK disentuh di
   tahap ini.
3. Penanda {{nama}} {{posisi}} {{link}} {{tenggat}}; {{link}} wajib — kecuali
   prescreening mode WhatsApp ({{pertanyaan}} wajib, tanpa {{link}}). Kalimat
   terkunci undangan psikotes (24 jam, "mohon tidak diteruskan kepada orang lain",
   nama asli tes tidak disebut) tetap dikunci dan tampil sebagai baris abu bergembok;
   template yang melanggar ditolak saat DISIMPAN dan saat DIKIRIM, memakai pemeriksa
   yang sama dengan cek:whatsapp/cek:undangan (satu aturan, bukan dua).
4. Suntingan: "pengiriman ini saja" (bawaan) / "perbarui template default lowongan
   ini". Teks yang BENAR-BENAR terkirim disimpan per kandidat (usulkan tempatnya) —
   KECUALI prescreening mode WhatsApp: hanya jam dibuka + judul template.
5. Email: satu permintaan per kandidat, berurutan (pola massal() yang ada), yang
   gagal disebut namanya, KonfirmasiKirim tetap. Untuk sementara tolak pengiriman
   email > 150 sekaligus dengan pesan jelas — antrean per jam menyusul di Tahap 5.
6. WhatsApp TIDAK PERNAH otomatis: antrean, tombol "Buka WhatsApp" per kandidat
   berupa <a target="_blank"> sungguhan, status "Dibuka jam" (bukan terkirim),
   peringatan + saran jeda, nomor tak terbaca → tawarkan email. Tautan diterbitkan
   saat antrean disiapkan; antrean bisa dilanjutkan setelah jendela ditutup.
   Ingat: link tes hanya bisa ditampilkan ulang lewat rebuildCandidateLink() dan
   setiap pembukaan dicatat — pertahankan pencatatan itu.

Tampilan mengikuti mockup dan komponen dari Tahap 1.

Verifikasi: typecheck, cek:whatsapp, cek:undangan, cek:screening, cek:surat;
build dengan dev server dimatikan. Kirim satu email percobaan ke alamat saya lewat
npm run cek:mail -- --kirim <alamat> hanya kalau saya memintanya. Perbarui CLAUDE.md
(termasuk menandai keputusan 22 September soal pratinjau WA dan "WA hanya satu
kandidat" sebagai tidak berlaku untuk jenis kiriman ini).
```

---

## Tahap 4 — Pop-up tinjau, Tidak lolos & Mengundurkan diri di setiap tab

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 4, 5, 7
- docs/mockup/progress-rekrutmen/: LolosCV-TinjauJawaban, Psikotes-TinjauHasil,
  Inbox-TidakLolos, dan menu ⋯ yang terbuka di LolosCV.dc.html
- CLAUDE.md: "Meninjau jawaban screening", "Susunan jendelanya", "Meninjau hasil
  psikotes & menjadwalkan interview", "Hasil tes dikirim ke USER".

Yang dikerjakan:
1. Pop-up Tinjau jawaban prescreening — HANYA untuk mode "lewat aplikasi" (mode
   WhatsApp memakai pop-up Catat keputusan dari Revisi A): kolom kiri (kotak SoW
   bila tautannya memuat naskah; isian baku), kolom kanan (kartu jawaban, nomor
   menyeluruh, tautan tugas dibuka di tab baru). Tanpa kunci jawaban — fitur itu
   dibatalkan. Kaki tetap: catatan HRD
   (wajib untuk Tidak lolos, tidak sampai ke kandidat) + Tidak lolos · Cadangan ·
   Lanjut ke psikotes. Pakai ulang IsiJawabanScreening & NaskahTampil — jangan
   menulis penampil kedua.
2. Pop-up Tinjau hasil psikotes: tambah tab "Prescreening" di depan tab per tes
   (mode WhatsApp: keputusan, status SoW, catatan, dan "jawaban ada di WhatsApp");
   label tab = nama asli + samaran; kartu ProfilHasil TIDAK diubah isinya; tombol
   "Lolos" menyebut tahap tujuan menurut pemetaan lowongan.
3. Menu ⋯ per baris di SETIAP tab: Cadangan · Mengundurkan diri · Tidak lolos |
   Rincian lamaran · Ubah data & posisi.
4. Pop-up Tidak lolos (1 atau banyak): alasan wajib kalau sudah ada hasil yang
   ditinjau, opsional di Inbox; kabar lewat Email / WhatsApp (antrean) / tidak
   dikabari, memakai jendela & template dari Tahap 3. Massal hanya untuk keadaan
   yang belum punya hasil ditinjau; yang sedang mengerjakan psikotes tetap tidak
   bisa ditolak sampai selesai. Tercatat tahap gugurnya.

Tampilan mengikuti mockup dan komponen dari Tahap 1.

Verifikasi: typecheck, cek:tahap, cek:hasil, cek:screening; build dengan dev server
dimatikan. Perbarui CLAUDE.md.
```

---

## Tahap 5 — Antrean email per jam (DITUNDA — jalankan hanya kalau volume > 150/jam mulai terjadi DAN Vercel Pro sudah aktif)

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca docs/keputusan-alur-ui-2026-10.md bagian 6 dan CLAUDE.md bagian batas kirim
hosting (2.400/hari, 200/jam, maksimal 20 penerima per pesan, jatah dipakai bersama
sistem Infarm lain).

Vercel Pro sudah aktif. Ganti penolakan "> 150 email sekaligus" dari Tahap 3 dengan
antrean: email yang melewati jatah aman per jam ditunda ke jam berikutnya lewat
cron, bisa dilanjutkan bila terputus, punya pemicu manual, dan tampil di layar
(berapa terkirim, berapa menunggu, perkiraan selesai). Surat yang menunggu antrean
bukan kegagalan dan tidak boleh masuk "Surat belum terkirim". Tetap satu pesan satu
penerima. Usulkan berapa jatah aman per jam (sisakan ruang untuk sistem lain).

Verifikasi: typecheck, cek:surat; build dengan dev server dimatikan. Perbarui
CLAUDE.md, termasuk bagian Vercel Hobby yang sudah tidak berlaku.
```

---

## Tahap 6 — Samakan tampilan halaman HRD lainnya

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Tahap 1–4 sudah selesai. Terapkan komponen bersama dan gaya dari Tahap 1 ke SEMUA
halaman HRD yang tersisa (Kandidat, Lowongan, Dokumen & Form, Simulasi, Surat belum
terkirim, Pengguna, halaman sesi & hasil, tab Progress rekrutmen sesudah Psikotes),
mengikuti docs/keputusan-alur-ui-2026-10.md bagian 8 dan pola mockup. Juga halaman
kandidat (/t, /s) dan halaman user (/u): huruf, warna, tombol, dan kartu saja.

Dua perubahan tata letak berlaku untuk SEMUA halaman HRD. Kerjakan ini LEBIH DULU,
sebelum menyentuh halaman satu per satu. Keduanya MENGGANTIKAN angka di mockup
(docs/keputusan-alur-ui-2026-10.md bagian 8.3 dan 8.4).

A. Lebar area kerja. Sekarang isi halaman berhenti di 1240px, jadi di layar lebar
   tepi kiri-kanannya terlalu longgar. Ganti jadi max-width 1600px dengan tepi 24px
   (16px di ponsel).
   - SATU wadah tata letak bersama untuk bilah atas DAN isi halaman, supaya wordmark
     sejajar dengan judul halaman. Jangan menulis max-width di tiap halaman.
   - Tabel memakai lebar tambahan untuk kolomnya, bukan untuk ruang kosong.
   - Paragraf keterangan tetap dibatasi ±75 karakter per baris supaya enak dibaca.
   - Pop-up tidak ikut melebar.

B. Bilah atas dalam SATU baris lurus, tinggi ±56px:
   [infarm REKRUTMEN]  [menu …]  ……  [jam WIB]  [nama · peran ▾]
   - Menu (urutan tetap): Kandidat, Progress rekrutmen, Surat belum terkirim,
     Lowongan, Form screening, Test & norma, Simulasi psikotes. Bentuk pil seperti
     sekarang, tidak pernah turun ke baris kedua (nowrap). Kalau ruangnya tidak
     cukup, menu bergulir mendatar di tempatnya.
   - "Pengguna", "Akun saya", dan "Keluar" pindah ke menu tarik pada tombol
     nama pengguna. "Pengguna" tetap hanya tampil untuk admin.
   - Jam dalam satu baris: "Sel, 20 Okt 2026 · 13.48.13 WIB", huruf Geist dengan
     angka tabular (bukan huruf mono), 12px redup. Aturan JamSekarang tetap: zona
     dipaku WIB, detik tampil, ruangnya disediakan sebelum jam muncul.
   - Di ponsel: wordmark dan tombol nama tetap terlihat, menu bergulir mendatar,
     jam boleh disembunyikan.
   Setelah A dan B terpasang, tunjukkan hasilnya di Progress rekrutmen lalu
   BERHENTI, supaya saya bisa memeriksanya sebelum halaman lain disentuh.

Hanya tampilan — tidak ada perubahan perilaku, kueri, atau route. Layout runner tes
tetap tidak berubah. Cari dan buang sisa hex mentah dan warna biru.

Kerjakan per halaman, sebutkan daftarnya di rencana, dan berhenti setelah tiap
kelompok halaman supaya saya bisa memeriksanya di layar.

Verifikasi: typecheck; build dengan dev server dimatikan.
```

---

## Di luar prompt ini

- **Pengaturan lowongan** (departemen, anggaran gaji opsional, user peminta dengan
  "ikut interview" & "terima hasil", tab Dokumen, tab Psikotes baca saja) — buat
  mockup-nya dulu, lalu prompt tersendiri.
- Interview dijadwalkan per kandidat lalu dikirim bersamaan.
- Halaman pengelolaan template (setelahnya kalimat terkunci bisa disunting HRD).
