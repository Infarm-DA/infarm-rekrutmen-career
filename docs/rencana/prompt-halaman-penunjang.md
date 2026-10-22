# Prompt Claude Code — Halaman penunjang: Pengaturan lowongan, Template pesan, Psikotes

Berkas ini **terpisah** dari `prompt-claude-code.md` (Tahap 1–6 + Revisi A).
Diperbarui 21 Oktober 2026: setelah **H1 selesai** (commit `d606994`), ditambah
keputusan HRD 21 Oktober (H2 butir 7–8, H5 butir 6, H7a, H7b).

## Sebelum lanjut ke H2

1. **JANGAN menimpa `docs/keputusan-alur-ui-2026-10.md` di repo** dengan salinan dari
   luar. Sesi H1 sudah menyelaraskannya (4.2, 4.3, 9a, 10) dan versi di repo sekarang
   yang benar.
2. **Jalankan `npm run db:deploy` di produksi sebelum deploy H1.** Migrasi
   `20261022120000_tautan_sow_lowongan` belum terpasang di sana.
3. Pastikan cadangan database terbaru ada. H2, H4, H5, H6, dan H7a menambah migrasi.
4. Sebelum H7b: siapkan satu proyek Supabase gratis kedua untuk staging (H7b menulis
   langkah lengkapnya).

## Cara memakai

- **Satu tahap = satu sesi baru** Claude Code, dimulai di **mode rencana**.
- Urutan: **H2 → H3 → H4 → H5 → H6 → Revisi B → H7a → H7b**. H4–H6 tidak bergantung pada H2–H3, tapi
  urutan ini menjaga satu halaman selesai sebelum halaman berikutnya disentuh.
- Selesai satu tahap: cek di layar, bandingkan dengan mockup, commit, baru lanjut.
- Selama menguji: jangan menekan tombol yang mengirim pesan ke kandidat sungguhan.

## Keadaan setelah H1 (dibaca semua tahap berikutnya)

Tempel blok ini di awal setiap prompt H2–H7b, sebelum isi prompt-nya:

```
Konteks keadaan repo (H1 selesai, commit d606994):
- Menu: Kandidat · Progress rekrutmen · Surat belum terkirim · Pengaturan lowongan ·
  Template pesan · Psikotes.
- /hrd/pengaturan-lowongan?tab=lowongan|dokumen memanggil IsiLowongan.tsx dan
  IsiDokumen.tsx apa adanya (judul ganda; tab Dokumen masih punya sub-tab sendiri:
  SoW · Prescreening · Form data diri · Tes Teknis · Pemetaan lowongan).
- /hrd/template-pesan?tab=interview berisi editor template WA interview lama;
  prescreening, psikotes, tidak-lolos masih kotak keterangan kosong. Template
  PRESCREENING_WA dan psikotes saat ini hanya bisa disimpan lewat jendela kirim.
- /hrd/psikotes?tab=tes|simulasi memanggil IsiTes.tsx / IsiSimulasi.tsx; video masih
  kotak kosong.
- Alamat lama /hrd/lowongan, /hrd/screening, /hrd/tes, /hrd/simulasi dialihkan 307.
- positions.sow_url (bacaTautanSow() di src/lib/sow.ts) diisi di jendela Rincian
  lowongan LAMA; {{sow}} hanya sah di PRESCREENING_WA.
- Struktur Revisi A yang berlaku: positions.mode_prescreening (bawaan WHATSAPP);
  template_kiriman jenis PRESCREENING_WA khusus per lowongan, TANPA template umum
  (lowongan tanpa template = belum bisa dikirimi prescreening); {{pertanyaan}}
  OPSIONAL; pop-up Catat keputusan menyimpan sow_dicatat di screening_submissions
  jenis PRESCREENING_WA; penyusun pesan pesanWaUntuk() / bahanPesanWa() di
  src/lib/prescreening-wa.ts.
- Izin akses belum diubah: semua halaman masih requireHrd().
Kalau mockup atau bagian 9a berselisih dengan keadaan di atas, keadaan di atas yang
berlaku — sebutkan selisihnya di rencana dan perbarui 9a supaya sama.
```

---

## H1 — Menu baru, alamat lama, dan tautan SoW di lowongan ✅

Selesai, commit `d606994`. Prompt-nya tidak dipakai lagi.

---

## H2 — Pengaturan lowongan

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 8 dan 9a (Pengaturan lowongan)
- docs/mockup/halaman-penunjang/: PL-Lowongan, PL-Rincian, PL-Dokumen
- IsiLowongan.tsx, IsiDokumen.tsx, jendela Rincian lowongan lama (termasuk kotak
  "Tautan SoW" dari H1), tab Pemetaan lowongan, dan PaketTahap di src/lib/tahap.ts
- CLAUDE.md: "Lowongan adalah data", "Nama lowongan DIHITUNG", "Rincian lowongan",
  "Pemetaan lowongan", "Pustaka naskah & form screening", "Hasil tes dikirim ke USER"
  (termasuk "Form kandidat TIDAK ikut" dan catatan internal HRD yang tidak boleh
  sampai ke user).

Yang dikerjakan:
1. Tab Lowongan sesuai PL-Lowongan: kartu lowongan + formulir "Buka lowongan baru".
   - Departemen: tabel data yang dikelola HRD (slug unik, pola sama dengan jenis
     form), dipilih dari dropdown. TIDAK ikut nama lowongan.
   - Anggaran gaji: rentang min–maks, opsional, angka bulat (bacaRupiah()). HANYA
     HRD: tidak boleh termuat di /t, /s, /u, maupun surat apa pun. Saring di KUERI
     (`satisfies Prisma.XxxSelect`), bukan di tampilan.
2. Halaman Rincian lowongan sesuai PL-Rincian, MENGGANTIKAN jendela Rincian lama
   (termasuk kotak Tautan SoW dari H1 — pindahkan, jangan digandakan):
   - informasi lowongan;
   - user peminta: tambah "ikut interview" dan "terima hasil: prescreening /
     psikotes / tes teknis". Untuk user yang SUDAH ADA, pilih nilai bawaan yang tidak
     mengubah perilaku sekarang dan jelaskan di rencana. "Terima hasil" jadi centang
     bawaan saat mengirim hasil (masih bisa diubah saat mengirim); "ikut interview"
     jadi tamu undangan bawaan. Hasil prescreening mode WhatsApp ke user hanya
     keputusan + status SoW — catatan HRD TIDAK PERNAH ikut; formulir data diri tidak
     pernah ikut;
   - pemetaan: prescreening + mode, tautan SoW (positions.sow_url), paket psikotes
     berurutan, tes teknis, formulir data diri — lewat jalan tulis yang SUDAH ADA
     (action PAKET / SCREENING), bukan jalan tulis kedua. Untuk mode WhatsApp,
     tampilkan juga apakah lowongan ini sudah punya template PRESCREENING_WA (kalau
     belum: "belum bisa dikirimi prescreening" + tautan ke Template pesan);
   - kartu "perjalanan pelamar lowongan ini", diturunkan dari pemetaan.
3. Tab Dokumen sesuai PL-Dokumen, SATU tingkat: Prescreening · Tes teknis · Formulir
   data diri. Pratinjau teks {{pertanyaan}} memakai penyusun dari prescreening-wa.ts
   (bukan salinan). SoW pustaka aplikasi disembunyikan dari tampilan utama, tidak
   dihapus.
4. Sub-tab Pemetaan lowongan DIBUANG setelah seluruh isinya tersedia di Rincian
   lowongan. Pastikan tidak ada pengaturan yang hanya bisa diubah di sana.
5. PaketTahap.sow di tahap.ts masih menunjuk SoW pustaka (naskah_id). Periksa apakah
   ia masih ikut menentukan tahap dilewati atau tidak; menurut bagian 4.5, SoW BUKAN
   syarat apa pun. Selaraskan kalau perlu dan kunci lewat cek:tahap.
6. Judul ganda di halaman ini hilang: IsiLowongan/IsiDokumen tidak lagi menggambar
   judulnya sendiri di dalam halaman baru.
7. Keputusan HRD 21 Okt 2026 — PAKET TES BERUBAH:
   - Mengubah paket tes di pemetaan lowongan hanya berlaku untuk kandidat yang BELUM
     diterbitkan link psikotesnya. Link yang sudah terbit tetap memakai paket lama.
     Sebelum menyimpan, tampilkan berapa kandidat berjalan yang TIDAK ikut berubah.
   - Mengubah paket satu kandidat yang linknya sudah terbit (fitur "sesuaikan paket
     tes" yang sudah ada) = menerbitkan LINK BARU. Jendelanya wajib menegaskan bahwa
     HRD harus memberi tahu kandidat, dan menawarkan pengiriman lewat jendela kirim
     bersama (email / antrean WA). Tes yang sudah selesai dikerjakan tidak hilang.
     Periksa apakah perilaku fitur lama sudah begini; sebutkan selisihnya di rencana.
8. Keputusan HRD 21 Okt 2026 — LOWONGAN DITUTUP saat masih ada kandidat berjalan:
   proses kandidat tetap jalan, tapi barisnya DITANDAI (lencana "lowongan ditutup") di
   semua tab Progress rekrutmen dan di Rincian lowongan. Sambungkan statusLowongan()
   yang sudah ada. Saat menutup lowongan, tampilkan berapa kandidat yang masih berjalan.

Tampilan mengikuti mockup dan komponen dari Tahap 1.

Verifikasi: typecheck, cek:lowongan, cek:screening, cek:tahap, cek:hasil-user; build
dengan dev server dimatikan. Perbarui CLAUDE.md (departemen, anggaran gaji & larangan
tampilnya, pengaturan user, pemetaan pindah ke Rincian lowongan, tab Pemetaan dibuang).
```

---

## H3 — Template pesan

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 6 dan 9a (Template pesan)
- docs/mockup/halaman-penunjang/: TP-Prescreening, TP-Psikotes
- template_kiriman, prescreening-wa.ts, editor template WA interview yang sudah
  dipindah ke /hrd/template-pesan?tab=interview, dan jendela kirim (prescreening WA,
  link psikotes, tidak lolos).

Yang dikerjakan:
1. Isi ketiga tab yang masih kosong (prescreening, psikotes, tidak-lolos) mengikuti
   tata letak TP-Prescreening / TP-Psikotes: daftar template jenis itu → penyunting →
   pratinjau. Tab interview menyesuaikan tata letak yang sama tanpa mengubah
   perilakunya.
2. SATU tabel: template_kiriman. Jangan membuat tabel kedua.
3. Aturan per jenis:
   - PRESCREENING_WA: KHUSUS PER LOWONGAN, TANPA template umum (keputusan Revisi A —
     mockup TP-Prescreening yang menampilkan baris "Umum (cadangan)" TIDAK diikuti).
     Daftarnya menampilkan semua lowongan bermode WhatsApp; yang belum punya template
     tampil "belum ada template — belum bisa dikirimi prescreening" dengan tombol
     "Buat template".
   - Undangan psikotes (email + WA): satu template umum per saluran.
   - Undangan interview: tetap seperti sekarang (variasi boleh, satu default).
   - Tidak lolos (email + WA): SATU template umum untuk semua tahap; rancang datanya
     supaya per tahap bisa ditambah kelak tanpa migrasi besar, tapi jangan bangun
     layarnya sekarang.
4. Pemeriksaan saat DISIMPAN — fungsi murni, SATU tempat, dipakai halaman ini DAN
   jendela kirim (suntingan sekali pakai juga), diuji lewat cek:*:
   - DITOLAK: {{link}} hilang pada undangan psikotes; nama asli tes tertulis (daftar
     dari nama-tes.ts / TestDefinition, dicocokkan sebagai kata utuh, tidak peka huruf
     besar-kecil, supaya "disc" di dalam "discount" tidak tertangkap); {{sow}} dipakai
     di jenis selain PRESCREENING_WA (aturan H1).
   - PERINGATAN, tetap boleh disimpan: "mohon tidak diteruskan kepada orang lain"
     hilang; tenggat "24 jam" hilang atau diubah; {{sow}} tidak dipakai padahal
     lowongan punya tautan SoW; {{sow}} dipakai padahal lowongan belum punya tautan
     SoW. {{pertanyaan}} OPSIONAL — tidak diperiksa.
   Pengunci lama di cek:whatsapp / cek:undangan yang selama ini MENOLAK kalimat
   "mohon tidak diteruskan" dan "24 jam" dilonggarkan jadi peringatan — dengan sadar,
   dicatat di CLAUDE.md.
5. Pratinjau terisi: tampilkan pesan yang SUDAH terisi (tautan SoW sungguhan dari
   lowongan, daftar pertanyaan sungguhan) untuk kandidat contoh yang jelas bertanda
   contoh. Perbaiki juga pratinjau di jendela kirim prescreening WA yang sekarang
   masih menampilkan penanda sebagai pil — tampilkan untuk kandidat pertama yang
   dipilih.
6. Catat siapa dan kapan terakhir mengubah setiap template, dan tampilkan di layar.

Tampilan mengikuti mockup dan komponen dari Tahap 1.

Verifikasi: typecheck, cek:whatsapp, cek:undangan, cek:screening; build dengan dev
server dimatikan. Perbarui CLAUDE.md dan bagian 9a (aturan pemeriksaan final).
```

---

## H4 — Psikotes: daftar tes, kelengkapan, video instruksi, izin admin

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 9a (Psikotes)
- docs/mockup/halaman-penunjang/: PS-Tes, PS-Video
- IsiTes.tsx, IsiSimulasi.tsx, src/lib/guards.ts
- CLAUDE.md: "Nama test disamarkan", "Video instruksi lewat YouTube lebih dulu",
  "Video instruksi di Supabase Storage", "Simulasi psikotes untuk HRD", dan "Jangan
  pernah mengarang angka atau teks psikometri".

Yang dikerjakan:
1. Tab Tes sesuai PS-Tes, menggantikan isi IsiTes.tsx yang dipanggil apa adanya:
   satu baris per tes — nama asli + samaran, aktif/mati (aturan isActive yang ada,
   termasuk "hanya satu bentuk Kraepelin aktif"), jumlah soal & waktu, norma yang
   berlaku (versi + tanggal), kelengkapan. Semua angka DIBACA dari data; yang tidak
   ada ditulis "—".
2. Panel Kelengkapan: sebisa mungkin DIHITUNG dari data (sel norma kosong, tautan
   video kosong, lebar gambar CFIT di bawah 1.500 px). Yang tidak bisa dihitung
   (mis. "130 soal Kraepelin masih acak", "2 kombinasi DISC belum ada aturannya")
   dari satu berkas data kecil yang jelas bertanda ditulis tangan.
3. Tab Video instruksi sesuai PS-Video, menggantikan kotak kosong: enam tautan YouTube
   pindah dari prisma/data/video-youtube.json ke database (isi awal diambil dari
   berkas itu sekali). Pemeriksa tetap video-youtube.ts (murni); cek:video tetap
   lolos. Urutan pemutaran tidak berubah: YouTube → berkas Supabase → tanpa video.
   Tampilkan apa yang sebenarnya diputar sekarang per video.
4. Tab Simulasi tetap isi lama, tanpa judul ganda.
5. IZIN AKSES (belum diterapkan di H1): semua HRD boleh MELIHAT halaman Psikotes dan
   memakai Simulasi; MENGUBAH (aktif/mati tes, tautan video, dan nanti norma & gambar
   CFIT di H5–H6) hanya admin. Terapkan di halaman DAN di route API-nya — pakai hasil
   guard (requireHrd / getApiHrdUser), bukan session.user. Setiap perubahan dicatat
   beserta siapa dan kapan.

Tampilan mengikuti mockup dan komponen dari Tahap 1.

Verifikasi: typecheck, cek:video, cek:simulasi, cek:profil; build dengan dev server
dimatikan. Perbarui CLAUDE.md (sumber tautan video sekarang database; aturan admin
halaman Psikotes).
```

---

## H5 — Norma: ubah sel & unggah berkas

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 9a (Norma)
- docs/mockup/halaman-penunjang/PS-Norma.dc.html
- CLAUDE.md: "Jangan pernah mengarang angka", "Data psikometri adalah berkas",
  "Norma dibaca dari database", "Kedua ujung tabel IQ berupa BATAS", koreksi norma
  Kraepelin 18 Agustus 2026, serta seluruh importer norma di scripts/ dan
  prisma/data/.

Keputusan HRD: norma boleh diubah lewat layar — UNGGAH BERKAS untuk perubahan besar,
UBAH SEL untuk perubahan kecil. Ini mengubah aturan lama "data psikometri adalah
berkas"; jelaskan di rencana bagaimana kedua sumber (berkas di repo dan versi dari
layar) tetap bisa ditelusuri.

Yang dikerjakan:
1. Lingkup: hanya tabel norma berversi di database (norm_tables / norm_bands) — PAPI,
   DISC, Kraepelin, CFIT (tabel IQ). Teks/JSON lain (kategori IQ, interpretasi
   Kraepelin, profil DISC) hanya ditampilkan, tidak diubah.
2. SATU pemeriksa: aturan validasi importer dipindah ke fungsi murni yang dipakai
   importer DAN layar (tidak berlubang, tidak bertumpang tindih, rentang penuh per
   tes, baris batas berlabel seperti "di bawah IQ 55" tetap didukung). Uji lewat cek:*.
3. Ubah sel: salin versi aktif → sunting → pemeriksa → simpan sebagai VERSI BARU.
   Sel yang diubah ditandai beserta nilai semula.
4. Unggah berkas: format SAMA dengan berkas di prisma/data/ → pratinjau perbedaan →
   pemeriksa → versi baru.
5. Keduanya: alasan WAJIB; dicatat siapa dan kapan; versi lama tidak pernah dihapus;
   sel kosong tetap kosong (tanpa interpolasi).
6. Keputusan HRD 21 Okt 2026 — HASIL LAMA SETELAH NORMA BARU. Saat menyimpan versi
   baru, HRD memilih:
   a. tidak menghitung ulang (bawaan) — hanya kandidat berikutnya yang memakai norma
      baru;
   b. hitung ulang hasil dalam RENTANG WAKTU yang dipilih HRD (tanggal selesai
      dikerjakan dari–sampai), dengan pilihan tambahan:
      - "jangan ubah hasil yang sudah dikirim ke user" (BAWAAN): halaman /u tetap
        menampilkan hasil versi saat dikirim;
      - "perbarui juga hasil yang sudah dikirim ke user".
   Sebelum dijalankan, tampilkan jumlahnya: berapa hasil dihitung ulang, berapa di
   antaranya sudah dikirim ke user, dan ke user siapa saja.
   Untuk itu, hasil yang dikirim ke user harus MEMBEKU: catat versi norma (atau salinan
   hasilnya) saat dikirim, dan halaman /u membaca yang dibekukan itu. Usulkan
   bentuknya di rencana dan jelaskan nasib hasil yang SUDAH dikirim sebelum fitur ini
   ada. Halaman hasil HRD dan /u menyebut "dihitung dengan norma versi … (tanggal)".
   Setiap hitung ulang tercatat: siapa, kapan, versi asal → versi baru, rentang waktu,
   jumlah hasil, dan apakah hasil terkirim ikut diperbarui. Hitung ulang memakai jalur
   recalculate yang sudah ada, berjalan bertahap dan bisa dilanjutkan.
7. Tombol "Unduh versi ini (CSV)" supaya berkas di repo bisa disamakan.
8. Hanya admin (aturan dari H4), di halaman dan route API.

Batasan: JANGAN mengubah rumus scoring. Jalankan semua verify:* yang relevan sebelum
dan sesudah; hasil untuk norma yang tidak diubah harus sama persis.

Verifikasi: typecheck, verify:disc, verify:papi, verify:kraepelin-grid, verify:cfit,
cek:papi-norms, cek:hasil, cek:hasil-user; build dengan dev server dimatikan. Perbarui
CLAUDE.md: aturan "data psikometri adalah berkas" yang baru, cara menelusuri versi
norma, dan aturan hasil terkirim yang membeku.
```

---

## H6 — Bank soal CFIT: lihat soal & ganti gambar

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu:
- docs/keputusan-alur-ui-2026-10.md bagian 9a (CFIT)
- docs/mockup/halaman-penunjang/PS-CFIT.dc.html
- CLAUDE.md seluruh bagian CFIT, terutama "Gambar soal TIDAK boleh di public/",
  "Kunci jawaban DISIMPAN", "Sebagian soal punya DUA kunci", "Bank soal CONTOH CFIT",
  "Perbesar gambar", dan cara video instruksi dilayani dari Supabase Storage.

Keputusan HRD: yang dibangun hanya MELIHAT bank soal dan MENGGANTI GAMBAR dengan
pindaian lebih tajam (minimal lebar 1.500 px). Menambah atau mengubah soal DITUNDA
(butuh tabel IQ baru dari psikolog) — tombolnya tampil tapi dikunci, beserta alasannya.

Yang dikerjakan:
1. Halaman bank soal per bagian (4 bagian, 50 soal) + bank soal contoh (simulasi):
   nomor global & nomor di gambar, jumlah pilihan, jumlah kunci per bagian, lebar
   gambar, tombol Perbesar.
2. Kunci jawaban TERSEMBUNYI secara bawaan; membukanya hanya admin dan setiap
   pembukaan dicatat. Kunci tetap tidak pernah terkirim ke halaman kandidat.
3. Ganti gambar: penyimpanan gambar pindah ke bucket PRIVAT Supabase Storage. Gambar
   tetap HANYA dilayani lewat route yang memeriksa izin; usulkan di rencana antara
   mengalirkan berkas lewat route atau mengarahkan ke tautan tertanda berumur sangat
   pendek, beserta ongkos kiriman datanya. Tidak boleh ada alamat publik.
   - Pindahkan gambar asli + gambar soal contoh ke bucket lewat satu skrip sekali
     jalan; folder lama dibuang dari outputFileTracingIncludes hanya setelah terbukti
     terbaca dari bucket.
   - Mengganti gambar meminta konfirmasi bahwa isinya soal yang SAMA; gambar lama
     tetap tersimpan; dicatat siapa, kapan, dan alasannya. Soal, kunci, dan norma
     tidak berubah, jadi tidak ada versi bank soal baru.
4. Hanya admin (aturan dari H4), di halaman dan route API.

Batasan: jangan mengubah scoring, kunci, jumlah jawaban per bagian, atau lamanya
bagian. Jangan memakai next/image untuk gambar soal.

Verifikasi: typecheck, verify:cfit, cek:simulasi; build dengan dev server dimatikan.
Lalu buka satu sesi Simulasi mode "sama persis" dan pastikan semua gambar CFIT
tampil. Perbarui CLAUDE.md (tempat gambar CFIT sekarang, cara menggantinya).
```

---

## Revisi B — Keputusan HRD 21 Oktober (jalankan setelah H6, sebelum H7a)

H2–H6 dijalankan dengan prompt versi sebelum keputusan 21 Oktober. Revisi B
melengkapinya. Tempel blok "Keadaan setelah H1" lebih dulu, lalu:

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Konteks: H2–H6 sudah selesai, tapi dijalankan dengan prompt SEBELUM keputusan HRD
21 Oktober 2026. Langkah pertama: PERIKSA kode dan laporkan per butir di bawah —
ada / sebagian / belum — beserta berkasnya. Bangun HANYA yang belum atau sebagian.
Jangan mengulang yang sudah benar.

Baca lebih dulu: docs/keputusan-alur-ui-2026-10.md bagian 9a, CLAUDE.md bagian
Pemetaan lowongan, "Membetulkan salah ketik / sesuaikan paket tes", "Hasil tes
dikirim ke USER", dan norma berversi yang dibangun H5.

Keputusan HRD 21 Oktober 2026:

1. PAKET TES BERUBAH
   - Mengubah paket tes di pemetaan lowongan hanya berlaku untuk kandidat yang BELUM
     diterbitkan link psikotesnya. Link yang sudah terbit tetap memakai paket lama.
     Sebelum menyimpan, tampilkan berapa kandidat berjalan yang TIDAK ikut berubah.
   - Mengubah paket satu kandidat yang linknya sudah terbit = menerbitkan LINK BARU.
     Jendelanya wajib menegaskan bahwa HRD harus memberi tahu kandidat, dan
     menawarkan pengiriman lewat jendela kirim bersama (email / antrean WA). Tes yang
     sudah selesai dikerjakan tidak hilang.

2. LOWONGAN DITUTUP saat masih ada kandidat berjalan: proses tetap jalan, tapi baris
   kandidat DITANDAI (lencana "lowongan ditutup") di semua tab Progress rekrutmen dan
   di Rincian lowongan. Sambungkan statusLowongan() yang sudah ada. Saat menutup
   lowongan, tampilkan berapa kandidat yang masih berjalan.

3. HASIL LAMA SETELAH NORMA BARU. Saat menyimpan versi norma baru, HRD memilih:
   a. tidak menghitung ulang (bawaan) — hanya kandidat berikutnya memakai norma baru;
   b. hitung ulang hasil dalam RENTANG WAKTU yang dipilih (tanggal selesai dikerjakan
      dari–sampai), dengan pilihan tambahan:
      - "jangan ubah hasil yang sudah dikirim ke user" (BAWAAN) — halaman /u tetap
        menampilkan hasil versi saat dikirim;
      - "perbarui juga hasil yang sudah dikirim ke user".
   Sebelum dijalankan, tampilkan berapa hasil dihitung ulang, berapa yang sudah
   dikirim ke user, dan ke user siapa saja.
   Hasil yang dikirim ke user harus MEMBEKU: catat versi norma (atau salinan hasil)
   saat dikirim, dan /u membaca yang dibekukan itu. Usulkan bentuknya di rencana dan
   jelaskan nasib hasil yang SUDAH dikirim sebelum fitur ini ada. Halaman hasil HRD
   dan /u menyebut "dihitung dengan norma versi … (tanggal)".
   Setiap hitung ulang tercatat: siapa, kapan, versi asal → versi baru, rentang
   waktu, jumlah hasil, dan apakah hasil terkirim ikut diperbarui. Memakai jalur
   recalculate yang sudah ada, bertahap dan bisa dilanjutkan.

Batasan: jangan mengubah rumus scoring; jalankan verify:* yang relevan sebelum dan
sesudah — hasil untuk norma yang tidak diubah harus sama persis.

Verifikasi: typecheck, cek:tahap, cek:lowongan, cek:hasil, cek:hasil-user, verify:*
yang relevan; build dengan dev server dimatikan. Perbarui CLAUDE.md dan tambahkan
bagian 9b di docs/keputusan-alur-ui-2026-10.md (keputusan HRD 21 Oktober 2026: butir
1–3 di atas, peringatan dua HRD, dan database staging).
```

---

## H7a — Penutup: sambungan antar-fitur, pemeriksa konsistensi, izin

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

H2–H6 sudah selesai. Tujuan tahap ini: memastikan semua fitur saling terhubung —
perubahan di satu bagian ikut terbaca benar di bagian lain — dan memasang pemeriksa
yang MENANGKAP kalau suatu hari sambungan itu putus.

Yang dikerjakan:
1. PETA DAMPAK — docs/peta-dampak.md. Telusuri kode dan susun tabel:
   "kalau X berubah → apa saja yang ikut terbaca/berubah → di mana dijaga (fungsi,
   cek:*, kueri)". Minimal mencakup:
   - pemetaan lowongan (prescreening, mode, SoW, paket tes, tes teknis, form) →
     perhitungan tab, gerbang psikotes, jendela kirim, kartu perjalanan pelamar;
   - mode prescreening diganti di tengah jalan; prescreening ditambah/dilepas;
   - paket tes diubah (aturan H2: link terbit tetap paket lama);
   - lowongan ditutup / jenjang atau posisi diganti → pencocokan subjek email, saringan
     posisi, {{posisi}}, lencana "lowongan ditutup";
   - departemen dihapus padahal dipakai; user peminta dinonaktifkan → tamu interview
     & penerima hasil bawaan;
   - template diubah dari halaman Template pesan DAN dari jendela kirim;
   - tes dimatikan padahal ada di paket lowongan;
   - daftar nama tes → pemeriksa template;
   - norma versi baru → hasil HRD, hasil terkirim yang membeku, panel Kelengkapan;
   - gambar CFIT / tautan video diganti → layar kandidat, simulasi, Kelengkapan;
   - setiap aksi di pop-up → angka tab, chip, baris (penyegaran layar).
   Untuk setiap baris yang BELUM dijaga apa pun, perbaiki atau tambahkan penjaganya,
   lalu tandai di tabel. Tambahkan ke CLAUDE.md: peta ini WAJIB dibaca dan diperbarui
   setiap kali menambah fitur.
2. PEMERIKSA KONSISTENSI DATA — npm run cek:konsistensi. Skrip BACA SAJA (tidak ada
   satu pun penulisan; kalau bisa memakai koneksi/peran database yang hanya bisa
   membaca). Aman dijalankan ke produksi. Melaporkan, dengan contoh baris:
   - lamaran yang tidak tepat di satu tab;
   - link psikotes terbit tanpa keputusan prescreening "Lanjut" pada lowongan yang
     memakai prescreening;
   - tes nonaktif di paket lowongan aktif;
   - lowongan bermode WhatsApp tanpa template PRESCREENING_WA;
   - template dengan nama asli tes, atau undangan psikotes tanpa {{link}};
   - lowongan dengan {{sow}} di template tapi tanpa tautan SoW;
   - user nonaktif yang masih tamu interview mendatang / penerima hasil bawaan;
   - lowongan tanpa departemen, atau merujuk departemen yang sudah tidak ada;
   - hasil yang merujuk versi norma yang tidak ada; hasil terkirim tanpa catatan
     pembekuan;
   - kandidat berjalan pada lowongan yang sudah ditutup (informasi, bukan kesalahan).
   Keluarannya ringkas: jumlah per jenis + paling banyak 5 contoh, tanpa data pribadi
   selain nama depan.
3. PERINGATAN DUA HRD (keputusan HRD 21 Okt 2026: peringatan, BUKAN kunci). Saat HRD
   membuka pop-up tindakan pada satu kandidat (kirim, catat keputusan, tinjau hasil,
   tidak lolos), catat "sedang dibuka oleh <nama> sejak <jam>". HRD lain yang membuka
   kandidat yang sama dalam beberapa menit terakhir melihat peringatan amber "sedang
   dibuka oleh Rina sejak 09.41". Tidak ada yang dikunci. Usulkan cara mencatatnya
   yang paling hemat (tanpa koneksi waktu-nyata) dan berapa menit batasnya.
   Tambahan: aksi yang mengubah keadaan menolak dengan pesan jelas kalau keadaan
   kandidat sudah berubah sejak pop-up dibuka (misalnya sudah diputuskan HRD lain),
   supaya keputusan kedua tidak menimpa yang pertama diam-diam.
4. AUDIT IZIN: daftar setiap route API dan server action yang MENGUBAH data, siapa
   yang boleh (HRD / admin), dan tombol layar yang memanggilnya. Setiap selisih antara
   layar dan server diperbaiki di server. Tulis daftarnya ke docs/peta-dampak.md.
5. AUDIT PENYEGARAN: setelah setiap aksi di Progress rekrutmen, angka tab, chip, dan
   baris ikut diperbarui; tidak ada tab yang menampilkan kandidat yang sudah pindah.
6. ALAMAT LAMA: pengalihan /hrd/lowongan, /hrd/screening, /hrd/tes, /hrd/simulasi dari
   307 menjadi permanen (308), parameter tetap mendarat di tab yang benar. Cari juga
   tautan ke alamat lama di dalam aplikasi dan di naskah surat, lalu ganti.
7. BERSIH-BERSIH: daftar komponen/route yang tidak dipakai lagi (sisa IsiLowongan /
   IsiDokumen / IsiTes, jendela Rincian lowongan lama, tab Pemetaan, kotak keterangan
   kosong). Hapus HANYA yang terbukti tidak dirujuk. Pustaka SoW aplikasi dan mode
   prescreening "lewat aplikasi" TIDAK dihapus. Tidak ada judul ganda; semua halaman
   HRD memakai bilah atas satu baris + lebar 1600px.
8. DOKUMEN KEPUTUSAN: pastikan bagian 9b di docs/keputusan-alur-ui-2026-10.md (dibuat
   Revisi B) sesuai dengan yang dibangun di tahap ini, terutama peringatan dua HRD.

Verifikasi: typecheck, semua cek:* yang ada, cek:konsistensi dijalankan ke database
pengembangan; build dengan dev server dimatikan. Perbarui CLAUDE.md.
```

---

## H7b — Database staging & uji alur ujung ke ujung

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Keputusan HRD 21 Okt 2026: dibuat database uji terpisah, supaya alur bisa diuji
ujung ke ujung tanpa menyentuh data pelamar sungguhan. Selama ini alur lewat database
BELUM PERNAH diuji (lihat docs/uji-manual.md bagian IL).

Yang dikerjakan:
1. Staging:
   - satu proyek Supabase TERPISAH (paket gratis) untuk staging; semua migrasi
     dipasang di sana dengan npm run db:deploy;
   - lingkungan Preview di Vercel memakai database staging, BUKAN produksi;
   - tuliskan langkah yang harus saya lakukan sendiri (membuat proyek, mengisi
     variabel lingkungan) dalam daftar singkat — jangan menebak kredensial.
2. PENGAMAN WAJIB di staging:
   - EMAIL TIDAK BOLEH TERKIRIM KE ORANG SUNGGUHAN. Di staging, semua surat dialihkan
     ke satu alamat uji (atau ditahan di log), dipaksa di kode berdasarkan variabel
     lingkungan — bukan sekadar "hati-hati".
   - Skrip isi data dan uji MENOLAK berjalan kalau DATABASE_URL menunjuk ke produksi.
   - Penarikan email lamaran (IMAP) dimatikan di staging.
3. Data contoh (npm run seed:staging): lowongan fiktif yang mencakup semua kombinasi —
   prescreening WA / lewat aplikasi / tanpa prescreening; dengan & tanpa SoW; paket
   tes lengkap / sebagian / tanpa psikotes; dengan & tanpa tes teknis; satu lowongan
   ditutup — beserta user peminta, departemen, template, dan kandidat fiktif yang
   jelas bertanda contoh (nama "Contoh …", email @contoh.test). Bisa dijalankan ulang
   dari nol.
4. Uji alur dengan Playwright (Chromium sudah terpasang). Minimal:
   - kandidat melewati setiap jalur sampai hasil psikotes muncul, termasuk Tidak lolos
     di setiap tahap dan Mengundurkan diri;
   - pengaturan diubah DI TENGAH jalan sesuai docs/peta-dampak.md (paket tes diubah,
     prescreening dilepas, mode diganti, lowongan ditutup, tes dimatikan, norma baru
     dengan & tanpa memperbarui hasil terkirim) dan hasilnya sesuai aturan;
   - gerbang psikotes menolak tanpa keputusan "Lanjut";
   - HRD biasa tidak bisa memanggil aksi admin lewat API;
   - peringatan dua HRD muncul;
   - setelah semua uji, npm run cek:konsistensi ke staging bersih.
   Kandidat mengerjakan tes lewat Simulasi atau jawaban otomatis; video tidak perlu
   diputar.
5. npm run uji:alur menjalankan semuanya ke staging, dengan laporan per skenario.
   Tambahkan ke docs/uji-manual.md mana yang sekarang otomatis dan mana yang tetap
   manual.

Verifikasi: uji:alur lolos di staging; typecheck; build dengan dev server dimatikan.
Perbarui CLAUDE.md (cara memakai staging, pengaman email, larangan menjalankan uji
ke produksi).
```

---

## Masih menunggu HRD / psikolog (bukan pekerjaan kode)

- Pindaian gambar CFIT minimal 1.500 px, satu gambar per soal, nomor sama (01–50).
- Tabel IQ baru kalau soal CFIT akan ditambah.
- Enam tautan YouTube video instruksi.
- Tinjauan norma Kraepelin untuk aturan kotak v2.
- Template PRESCREENING_WA untuk tiap lowongan bermode WhatsApp (tanpa template,
  lowongan itu belum bisa dikirimi prescreening).
