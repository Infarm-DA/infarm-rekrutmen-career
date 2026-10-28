# Interview & Lembar Kandidat — inventaris, rencana, pertanyaan (28 Oktober 2026)

Status: **RENCANA + MOCKUP, belum dibangun.** Belum ada kode, skema, atau
database yang diubah. Mockup ada di folder ini (lihat `README.md`); tangkapan
layar keadaan sekarang ada di `sebelum/`, dan perbandingan berdampingan ada di
`banding/`.

## Keputusan HRD (28 Oktober 2026) — MENANG atas usulan di bawah

| | Keputusan | Akibat pada rencana |
|---|---|---|
| T1 | **Tanpa aspek/skala.** Penilai mengisi catatan + memilih satu dari 4 hasil wawancara, sama dengan HRD. | Bagian D tetap seperti mockup. |
| T2 | **Ya** — begitu undangan interview terkirim, penilai otomatis bisa membaca hasil yang diizinkan "Terima hasil". | Bagian C: bekukan & buka bagian yang diizinkan saat undangan terbit. |
| T3 | **Ya** — penilai melihat nama, **jabatan**, rekomendasi, catatan penilai lain sesudah mengirim; hasil akhir HRD **tidak** ditampilkan. | Mockup `/u` menampilkan jabatan. |
| T4 | **"Perlu interview lanjutan" tetap ada**, tapi **tanpa fitur kelanjutan** — hanya catatan bahwa kandidat perlu diinterview lagi. | **Tidak ada putaran**: satu penilaian per tautan; kolom `putaran` dan `interview_putaran` dibuang dari rencana. Perilaku HRD memilih "Perlu interview lanjutan" di halaman sesi **tidak berubah** (kandidat kembali ke tab Interview untuk dijadwalkan ulang, seperti sekarang). Penilaian **hanya dikunci oleh hasil akhir** — Lolos, Tidak lolos, Kandidat tidak hadir; "Perlu interview lanjutan" dari HRD tidak mengunci, jadi penilai bisa memperbarui penilaiannya sesudah interview berikutnya (perubahannya tercatat dan ditandai "berubah"). |
| T5 | **Ya** — label kecil "formulir belum diisi / formulir diisi" di baris tab Interview. | Mockup `HasilInterview.dc.html` Layar 0. |
| T6 | **Tidak ada email pengingat.** | Tidak ada jenis surat baru. |
| T7 | **Ya; Cadangan dihitung keputusan akhir.** Tautan berhenti 3 hari sesudah lamaran keluar dari proses (Tidak lolos, Mengundurkan diri, Bergabung, **Cadangan**). Cadangan yang **dibatalkan** menghidupkan tautan lagi (masa berlaku dihitung dari keadaan, tidak disimpan). | Bagian C. |
| T8 | **Ya** — menyimpan jadwal tanpa mengirim apa pun masih dibutuhkan. | Tombol kaki **"Simpan jadwalnya saja"** (sekunder) di jendela Atur jadwal, terpisah dari saklar. Tidak mengirim ke kandidat, user, maupun menerbitkan Lembar/formulir; "Kirim undangan" massal tetap mengirimnya belakangan. |
| T9 | **Ya** — "Sudah dikabari di luar aplikasi" mengirim formulir dengan template undangan interview yang sama. | Tetap. |
| T10 | **Ya** — template WA tanpa `{{link_formulir}}` ditolak sampai disunting HRD. | Tetap. |
| T11 | **Ya** — formulir jadwal di **halaman sesi** (`/hrd/sessions/…`, `InterviewPanel.tsx`) diganti tombol yang membuka jendela **"Atur jadwal & kirim"** yang sama. | Mockup `HasilInterview.dc.html` Layar 3. |

Bagian di bawah ditulis sebelum keputusan ini; yang bertentangan dengan tabel di atas tidak berlaku.

---

Sumber keadaan sekarang: kode di `main` @ `44735cb`, plus tangkapan layar
`dev:staging` dengan data `UJI-ILK —`. Jumlah template di produksi dibaca
sekali lewat query **baca saja**.

---

## 0. Inventaris — keadaan sekarang

### 0.1 Jadwal interview

| Bagian | Keadaan sekarang | Berkas |
|---|---|---|
| Jendela | **"Atur jadwal interview"** (tombol baris "Atur jadwal & kirim" / "Ubah jadwal"). Isian: Mulai (WIB, tanggal + `PilihJam` 24 jam), Lama (30/45/60/90/120), Tempat atau tautan rapat, Nama pewawancara ("Hanya di email untuk user; tidak ke kandidat."), Catatan untuk kandidat. Ada fieldset "Undangan email ke pewawancara & user": user lowongan berupa centang (bawaan dari `ikut_interview`), ditambah "Email lain (dipisah koma)". Ada fieldset "Kandidat": nomor WA dan saklar **Kabari kandidat lewat**. | `src/app/hrd/_ui/JadwalInterview.tsx` |
| Saklar | `Email · WhatsApp · Tidak dikabari`, **bawaan WhatsApp**. Email mati selama template email interview belum disimpan atau kandidat tanpa email; server juga menolaknya (409). Yang dicentang **selalu** menerima email + .ics, termasuk saat "Tidak dikabari". | `JadwalInterview.tsx:114,448-485`; route sesi `SCHEDULE_INTERVIEW` (`src/app/api/hrd/sessions/[sessionId]/route.ts:754-832`) |
| Formulir data diri | **Hanya ikut lewat EMAIL** (`formIkut = kabar==='EMAIL' && sertakanForm && bisaKirimForm`). Centang "Sertakan **tautan form kandidat** di email yang sama." Bawaannya tercentang kalau belum pernah dikirimi. Masa berlaku "Form bisa diisi selama [1–90] hari", bawaan **14**. Tautannya diterbitkan server lewat `terbitkanTautan({ jenis: FORM })` **sebelum** surat disusun, lalu disisipkan ke `{{rincian}}`. Menerbitkan lagi **mematikan tautan lama**; jendelanya mengatakan itu. Lewat WhatsApp: "form kandidat tidak ikut". | `JadwalInterview.tsx:126-129,487-522`; `src/lib/undangan-interview.ts:150-180` |
| Panel WhatsApp | Sesudah disimpan lewat WA, jendela diganti panel **"Kirim undangan interview lewat WhatsApp"**. Isinya: kotak "Aplikasi tidak mengirim WhatsApp…", nomor + bacaan +62, pemilih template (acak di antara yang aktif), pratinjau yang tidak bisa disunting, tombol **Buka WhatsApp** (`<a target=_blank>`). Membuka WA dicatat di `review_logs` sebagai "DIBUKA", bukan "terkirim". | `PanelWaInterview.tsx`; route `…/wa-interview` |
| Baris tab Interview | Kolom Pelamar · Status · Posisi · Diterima · CV · Tindakan. Status hanya berisi "belum dijadwalkan" (amber) atau "interview {tgl} WIB". **Keadaan formulir data diri tidak tampil di baris**; hanya di jendela Rincian ("Data diri kandidat … belum diisi kandidat"). **"WA dibuka jam …" juga tidak tampil di baris interview** (hanya di riwayat). Menu ⋯ memuat: Kirim WA undangan · Tinjau hasil sebelumnya · Buka sesinya. | `LamaranList.tsx:326-346,610,1293-1363` |
| Simpan tanpa kirim | "Tidak dikabari" tanpa user tercentang = **jadwal disimpan saja**. Ada juga tindakan massal **Kirim undangan** (`KIRIM_UNDANGAN`, email) untuk jadwal yang sudah tersimpan. | route sesi `KIRIM_UNDANGAN` |
| Jendela kedua | Halaman sesi punya `InterviewPanel.tsx` sendiri untuk jadwal (centang `kirim`, tanpa saklar 3 pilihan). | `src/app/hrd/sessions/[sessionId]/InterviewPanel.tsx` |

### 0.2 Template pesan → Undangan interview

- Halaman `/hrd/template-pesan?tab=interview` (`&kanal=wa`), dengan saklar Email | WhatsApp. Komponennya `PenyuntingTemplate`, dan sisi WA menyimpan lewat `/api/hrd/template-wa` ke tabel `wa_templates`.
- **Penanda.** WA: `{{nama}} {{posisi}} {{tanggal}} {{jam}} {{lokasi}}`. Email: kelima itu + `{{rincian}}` (`template-kiriman.ts:112-122,314`).
- **Ditolak:**
  - penanda asing (termasuk `{{link}}` dan `{{tenggat}}`),
  - kurung kurawal yang tidak berpasangan,
  - nama asli tes,
  - **WA tanpa `{{tanggal}}`/`{{jam}}`**,
  - **email tanpa `{{rincian}}`** atau dengan `{{rincian}}` ganda.
- **Hanya peringatan:** email tanpa penutup sesudah `{{rincian}}`.
- **Kalimat terkunci:** `barisTerkunci()` hanya mengenal `{{link}}` (WAJIB_ADA) dan dua kalimat psikotes (DISARANKAN). Gembok hanya digambar di `JendelaKirim`. **Undangan interview tidak punya baris terkunci.**
- **Variasi WA:** sampai 5 versi (A–E), saklar "Aktif dalam rotasi", dan panel kirim memilih acak di antara yang aktif.
- **Naskah bawaan WA tidak ada.** Pustaka berangkat kosong; staging punya satu contoh dari seed.
- **Produksi (dibaca 28 Okt 2026):**
  - **1 template WA**: "Versi A", aktif, penanda `{{nama}} {{posisi}} {{tanggal}} {{jam}}`, **tidak memuat formulir/tautan**.
  - **1 template email** dengan `{{nama}} {{posisi}} {{rincian}}`.

### 0.3 Email internal ke user/pewawancara/HRD

`kirimJadwalInterview()` (`mailer.ts:558-769`) mengirim **satu email per penerima** (batas hosting 20 penerima/pesan).

- Penerima = tamu yang tercentang + email lain + alamat pengirim aplikasi (kotak HRD), dikurangi kandidat.
- Perihal: `Jadwal interview: {nama}`. Kalau jadwal diubah: `Perubahan jadwal interview: {nama}` + kalimat "telah DIUBAH".
- Isi:
  - Kandidat, Posisi, **Email, No. HP kandidat**.
  - Hari & waktu, Perkiraan menit, Tempat, Pewawancara, Catatan.
  - **Tautan dashboard `/hrd/sessions/{id}` "(perlu login dashboard rekrutmen)"**, hanya untuk sesi bertes.
  - Kalimat .ics dan kalimat berhalangan.
- Lampiran **.ics** dengan `uid` tetap + `revisi`, jadi kalender semua penerima menunjuk satu acara.
- Contoh nyata ada di `sebelum/05-email-internal-penilai.txt`.

### 0.4 `/u` dan "Kirim hasil ke user"

| Hal | Keadaan sekarang |
|---|---|
| Token | `result_links`, **unik `(test_session_id, position_user_id)`**, jadi satu tautan per penerima per sesi; bukan per kiriman. `tokenId` 16 byte acak + HMAC (`hasil-token.ts`), dan `rebuildResultLink()` menyusun ulang URL yang sama. Token baru hanya diterbitkan kalau tautan lama pernah dicabut. |
| Masa berlaku | `expiresAt = sekarang + hari`, bawaan **30** (1–90). **Diperpanjang tiap kirim ulang**; kirim ulang dari "Surat belum terkirim" tidak memperpanjang. |
| Pencabutan | Hanya **tidak langsung**: menonaktifkan user di Rincian lowongan (semua tautannya dicabut), atau mencabut centang "Terima …" (bagian disempitkan, dan dicabut kalau tidak tersisa). **Tidak ada tombol cabut per tautan.** Mengaktifkan kembali tidak memulihkan tautan. |
| Tab | `bagian text[]` ∈ PRESCREENING · PSIKOTES · UJIAN (kosong = tautan lama → psikotes + ujian). Prescreening hanya berisi keputusan + sikap SoW + tanggal. Psikotes = satu tab per tes (nama asli). Ujian = "Jawaban ujian tulis". **Kalau hanya satu tab, bilah tab tidak digambar.** |
| Salinan beku | `hasil_terkirim` dibuat saat surat benar-benar terkirim. Tautan ber-`dibekukan_pada` hanya membaca psikotes dari salinan. Prescreening & ujian selalu terkini. |
| Tidak berlaku | Inline di `page.tsx`: "Tautan tidak dikenali" (dua bunyi) dan **"Tautan sudah tidak berlaku — Hubungi tim rekrutmen Infarm bila Anda masih membutuhkannya."** (kedaluwarsa/dicabut/user nonaktif). |
| Kepala | Logo, "Hasil tes kandidat", nama, posisi · tes selesai, pil **Untuk {nama} · Rahasia — mohon tidak diteruskan · Tautan berlaku sampai {tgl}**. Tanpa kotak kuning. |
| Bawaan "terima hasil" | `position_users`: `ikut_interview` true, `terima_psikotes` true, `terima_ujian` true, `terima_prescreening` false. |
| Kontak kandidat | Tidak ada email/HP di `/u`. **Temuan:** kalau `candidate.fullName` kosong, `invitedEmail` dipakai sebagai nama (H1, kop cetak, bilah tab, surat). Ini bocor ke aturan E (`page.tsx:257`, `hasil-link.ts:305`). |

### 0.5 Hasil interview (HRD)

- Tab Hasil interview **tidak punya pop-up pencatatan**. Tombol utama baris adalah tautan **"Catat hasil interview"** (atau "Lanjutkan offering" kalau lolos), yang membuka halaman sesi `/hrd/sessions/{id}`.
- Pencatatannya ada di blok **"1. Hasil wawancara"** di `TahapanPanel.tsx`:
  - Radio **Lolos · Perlu interview lanjutan · Tidak lolos · Kandidat tidak hadir**, masing-masing dengan kalimat keterangan.
  - Untuk Tidak lolos: dropdown **alasan** (3 kode) + catatan **wajib**.
  - Textarea **"Catatan pewawancara"** ("Catatan ini tidak pernah dikirim ke kandidat.").
  - Tombol **Simpan** / Batal. Sesudah tersimpan: ringkasan + Ubah / Hapus catatan.
- **Tidak ada aspek penilaian dan tidak ada skala.**
- Data: `hiring_progress.interview_outcome` (enum PASSED/FAILED/NEXT_ROUND/NO_SHOW), `interview_outcome_note`, `interview_outcome_at`.
- Baris tab Hasil interview: Status "hasil belum dicatat" (amber) atau "lolos interview, penawaran belum disiapkan". **Tanpa centang, tanpa chip saringan.** Menu ⋯: Tinjau hasil sebelumnya (pop-up baca-saja) + Cadangan / Mengundurkan diri / Tidak lolos.

### 0.6 Mekanisme pemberitahuan yang bisa dipakai ulang

- **Lencana merah di menu bilah atas** (`Nav.tsx`, hitungan di `hrd/layout.tsx`): Progress rekrutmen (jawaban screening menunggu), Surat belum terkirim.
- **`BilahTab`**: `jumlah`, `menunggu` (titik hijau), `perhatian` (angka amber), `lencana {teks, nada}`. Tab Hasil interview sudah bertitik hijau kalau ada isinya.
- **`Lencana`** (`nada` hijau/netral/amber/merah/cokelat, `titik`, `denyut`), dan **`KotakPeringatan`** (amber).
- **Lencana per baris** di sel Status: "Link baru belum dikirim" (merah), "diam N hari", "cek nama", "… berbeda".
- **Chip saringan berhitung**: hanya tab Lolos CV & Psikotes (`TAB_BERCHIP`).
- **Kotak "Hasil interview menunggu keputusan"** di dashboard `/hrd`.

### 0.7 Tangkapan layar SEBELUM (`sebelum/`)

| Berkas | Layar |
|---|---|
| `01-tab-interview-belum-dijadwalkan` | Tab Interview, baris tanpa jadwal |
| `02a/b/c-atur-jadwal-*` | Jendela Atur jadwal: WhatsApp · Email · Tidak dikabari |
| `03a/b-template-interview-*` | Template pesan → Undangan interview: Email · WhatsApp |
| `04a-tinjau-hasil-dari-interview`, `04b-kirim-hasil-ke-user` | Tinjau hasil (baca-saja) & panel Kirim hasil ke user |
| `05-email-internal-penilai` (.png + .txt) | Email internal ke user (teks surat staging yang ditahan/dikirim) |
| `06a/b-tab-interview-*` | Tab Interview sesudah dijadwalkan + menu ⋯ |
| `07-panel-wa-interview` | Panel WhatsApp interview |
| `08a/c-u-lembar-*`, `08b-u-tautan-tidak-dikenali` | `/u` sekarang (penuh & atas) + halaman tautan tidak dikenali |
| `09-rincian-lowongan-user` | Rincian lowongan (user peminta) |
| `10a/b-tab-hasil-interview*`, `10c/d-*` | Tab Hasil interview + menu, halaman sesi & panel hasil wawancara |

Catatan: "cek nama" di beberapa tangkapan muncul karena nama data uji
berawalan "UJI-ILK —". Itu bukan bagian dari perubahan ini.

---

## 1. Rencana perubahan

Prinsip: **pakai komponen, pola, label, dan halaman yang sudah ada.** Yang baru
hanya hal yang diminta.

### A. Mengabari kandidat

| Butir | Dipakai ulang | Baru |
|---|---|---|
| Saklar saluran `Email · WhatsApp · Sudah dikabari di luar aplikasi`, bawaan **WhatsApp** | `SaklarSegmen` yang sama. Urutan tetap seperti sekarang (Email di kiri) supaya tidak mengubah kebiasaan; bawaan tidak berubah. | Pilihan ketiga menggantikan "Tidak dikabari" **hanya di jendela Atur jadwal** (dan `kabar` di route: `TIDAK` → `LUAR`). Jendela Tidak lolos tidak disentuh. |
| "Sudah dikabari di luar aplikasi" | Isian teks biasa (`KELAS_ISIAN`), `SaklarSegmen` kecil | **Keterangan wajib** (≤200 huruf, mis. "ditelepon 27/10"), dicatat apa adanya di `review_logs` ("Kandidat dikabari di luar aplikasi: …"). Tautan formulir tetap dikirim lewat **WhatsApp atau Email** (HRD memilih). Pesannya **template undangan interview yang sama** (jadwal tertulis + tautan formulir), jadi tidak perlu jenis template baru. |
| Formulir data diri **selalu ikut** | Baris bergembok bergaya "wajib ada" dari `JendelaKirim` (`IconGembok`, `bg-zinc-100`) | Centang "Sertakan…" **dibuang**; masa berlaku tetap bisa diubah (1–90, bawaan 14). Server: `sertakanForm` dipaksa `true` untuk ketiga saluran. |
| Formulir yang sudah pernah dikirim | `rebuildScreeningLink()` (tautan disusun ulang, bukan diterbitkan baru) | **Usulan aturan:** (1) sudah diisi (SETUJU) → tidak dikirim ulang, kalimatnya dikatakan; (2) belum diisi & masih berlaku → **tautan yang sama**; (3) kedaluwarsa & belum diisi → dibuka kembali (`BUKA_KEMBALI`, tanggal = sekarang + N hari), tetap tautan yang sama. Ini menggantikan "menerbitkan baru mematikan yang lama", yang di jalur "selalu ikut" akan mematikan tautan kandidat setiap kali jadwal diubah. |
| Penanda WA baru | Mesin penanda `penandaUntuk()` / `periksaTemplateKiriman()` | **`{{link_formulir}}`** dan **`{{batas_formulir}}`**, hanya untuk WA undangan interview. Email tidak berubah (tautan sudah ada di `{{rincian}}`). |
| Template yang tidak memuat `{{link_formulir}}` | Pola penolakan `{{link}}` di undangan psikotes; kotak "Template ini belum bisa dipakai: …" di panel WA | **Usulan: DITOLAK**, bukan ditempel otomatis. Alasannya: pratinjau = persis yang terkirim (keputusan 27 Okt untuk `{{rincian}}` menolak "bagian yang ditempel diam-diam"), dan HRD menulis kalimat formulirnya sendiri. `{{batas_formulir}}` **opsional**. |
| Nasib template lama | — | Produksi hanya punya **1** template WA. Rencana rilis: (1) deploy; (2) template tanpa penanda tampil di Template pesan dengan ✗ dan tidak bisa dipakai panel WA; (3) HRD menyuntingnya **sebelum** menjadwalkan interview berikutnya, atau aplikasi menyiapkan isi awal penyunting = template lama + paragraf formulir contoh (masih harus disimpan HRD). Selama belum disunting, saluran WhatsApp di jendela jadwal tetap bisa dipilih, tetapi panel WA menolak dengan kalimat yang menunjuk Template pesan. |
| Tidak ada tombol "Sudah terkirim" | Catatan "WA dibuka" di `review_logs` | Tidak ada. |
| Keadaan formulir di baris | — | Sekarang **tidak tampil** di baris tab Interview. Sesuai permintaan, tidak ada tombol/langkah baru. **Usulan opsional** (pertanyaan T5): satu lencana netral di sel Status, "formulir belum diisi" / "formulir diisi" — datanya sudah termuat (`kandidat`, `screening`), tanpa kueri baru. Tidak dimasukkan ke mockup sampai dijawab. |

### B. Email internal

| Butir | Rencana |
|---|---|
| Data kandidat | Hanya **Kandidat** dan **Posisi**. Baris Email dan No. HP dibuang dari `rincianInternal` (`mailer.ts:710-720`). |
| Tautan | `tautanSesi` (dashboard) diganti **tautan Lembar Kandidat milik penerima itu** (`rebuildResultLink(tokenId)`), dengan kalimat "khusus untuk Anda … mohon tidak diteruskan". |
| Penerima tanpa Lembar | "Email lain" (ketikan bebas) **tidak punya baris `position_users`**, jadi tidak bisa punya `result_links` (kolom itu wajib). Mereka menerima email tanpa tautan + satu kalimat. **Salinan ke kotak HRD** tetap memuat tautan dashboard. |
| Tetap | Satu email per orang, .ics dengan `uid` tetap, perilaku "Perubahan jadwal". Tautan Lembar **tidak berganti** saat jadwal diubah. |

### C. Lembar Kandidat = `/u` yang sudah ada

- **Satu tautan per kandidat × penerima**: sudah begitu, karena kunci unik `(sesi, user)` dan satu lamaran = satu sesi. Kandidat yang dijadwalkan "langsung interview" juga punya sesi tanpa tes, jadi aturannya tidak berubah. Tautan yang terbit lewat **"Kirim hasil ke user" sebelum interview dipakai lagi** saat undangan interview; isinya bertambah tab Penilaian interview.
- **Terbit otomatis saat undangan interview dikirim** untuk setiap user tercentang (`upsert` yang sama dengan `kirimHasilKeSatuUser`, tanpa mengirim surat hasil terpisah). `bagian` ditambah nilai baru **`INTERVIEW`** (text[], tanpa migrasi enum).
  - Bagian lain yang ikut adalah bagian yang memang diizinkan `terima_*` user itu. **Usulan:** saat undangan interview terbit, psikotes/ujian yang *diizinkan* dibekukan seperti kiriman hasil biasa, supaya penilai bisa membaca hasil sebelum wawancara. Itu yang dulu diwakili tautan dashboard.
  - **Kalau HRD tidak mau hasil psikotes ikut otomatis, ini pertanyaan T2.**
- **Tampilan `/u` tidak diubah.** Yang ditambah hanya:
  - (1) tab **Penilaian interview** paling kanan, hanya bila `bagian` memuat INTERVIEW dan sesi punya jadwal;
  - (2) satu baris jadwal di bawah baris posisi;
  - (3) bunyi pil masa berlaku untuk tautan "ikut proses".
- **Masa berlaku:** kolom baru `berlaku_ikut_proses`.
  - Selama lamaran masih di tab perjalanan (`masihBerjalan()`), tautan hidup.
  - Sesudah **keputusan akhir**, tautan berhenti **N = 3 hari kalender** kemudian (mengikuti sketsa). Usulan arti "keputusan akhir": lamaran keluar dari perjalanan, yaitu Tidak lolos, Mengundurkan diri, atau Bergabung; Cadangan **tidak** dihitung akhir.
  - `expiresAt` tetap diisi sebagai batas luar keselamatan (mis. 180 hari).
  - HRD tetap bisa mencabut (tombol baru di panel Kirim hasil).
- **Peralihan tautan lama:** semua `result_links` yang sudah ada = `berlaku_ikut_proses = false`, jadi perilakunya **tetap persis** (berlaku sampai `expiresAt`). Sebuah tautan baru beralih ke "ikut proses" saat undangan interview menambahkan bagian INTERVIEW kepadanya. Kirim ulang hasil biasa tidak mengubah mode. Di produksi saat ini hanya ada **1** tautan `/u`.
- **Identitas penilai = tautannya.** Token sudah 128 bit acak + HMAC, per orang. Penilaian disimpan dengan `result_link_id` + `position_user_id`, bukan dari isian nama.

### D. Tab Penilaian interview (`/u`)

- **Isian mengikuti HRD** (inventaris 0.5): **Rekomendasi** = 4 pilihan yang sama persis dengan TahapanPanel (Lolos · Perlu interview lanjutan · Tidak lolos · Kandidat tidak hadir, kalimat keterangan disalin) + **Catatan**. Catatan wajib untuk Tidak lolos, sama dengan HRD.
- **Dropdown alasan tidak ikut**: itu kode keputusan HRD dan tampil di laporan "Keluar dari proses".
- Aspek & skala 1–5 dari sketsa **tidak dipakai** (lihat bagian 3 dan T1).
- **Keterlihatan:** penilaian penilai lain tersembunyi sampai penilai ini mengirim. Sesudahnya tampil **nama, rekomendasi, catatan** (tanpa email; jabatan menunggu T3). Catatan HRD sendiri (`interview_outcome_note`) **tidak** pernah tampil di `/u`.
- **Bisa diubah** sampai HRD mencatat hasil wawancara (`interview_outcome` terisi); sesudah itu **dikunci**, tetap terbaca sampai tautan berhenti.
  - Kalau HRD **mencabut** catatan hasil, penilaian terbuka lagi.
  - **Tanpa putaran** (keputusan T4): "Perlu interview lanjutan" dari HRD tidak mengunci; penilai boleh memperbarui penilaiannya, dan perubahannya tercatat.
- **Keadaan yang dimockup:** belum mengisi · sudah mengisi · dikunci · tautan tidak berlaku (halaman yang sudah ada).
- **Tanpa email pengingat** (keputusan T6).

### E. Tab Hasil interview (HRD)

| Butir | Dipakai ulang | Baru |
|---|---|---|
| "N dari M penilai mengisi" di baris | `Lencana nada="netral"` di sel Status | hitungan per sesi |
| Tanda "penilaian berubah" | `Lencana nada="amber" titik` | muncul kalau ada riwayat perubahan yang belum ditandai dilihat. **Tanpa chip saringan**: tab ini tidak punya chip, dan pola chip hanya di Lolos CV/Psikotes. |
| Pop-up tinjau | **`TinjauHasilTes` yang sama**, tab baru "Penilaian interview" (paling kanan, lencana amber "N berubah"). Menu ⋯ di tab Hasil interview: "Tinjau hasil sebelumnya" → "Tinjau penilaian & hasil", terbuka di tab itu. | tabel per penilai + kotak perubahan (`KotakPeringatan`): nilai lama → baru, siapa, kapan, tombol **Tandai sudah dilihat** |
| HRD mengisi penilaiannya sendiri | Halaman sesi, blok "1. Hasil wawancara", **tidak berubah** | satu baris ringkasan penilai di atas blok itu |
| Kaki keputusan | tetap | — |
| Melihat/mencabut tautan | Panel **Kirim hasil ke user** (sudah menampilkan keadaan tautan per user) | lencana "penilai interview · mengisi/belum", keterangan masa berlaku "selama proses", tombol **Cabut tautan** per orang (penegasan inline) |

### F. Data (rencana, BELUM dibuat; semuanya hanya menambah, RLS menyala)

| Perubahan | Isi |
|---|---|
| `result_links.berlaku_ikut_proses boolean default false` | mode masa berlaku |
| `result_links.dicabut_oleh_id text null` | siapa yang mencabut manual (pencabutan otomatis tetap null) |
| nilai `'INTERVIEW'` di `result_links.bagian` | text[], tanpa migrasi enum |
| tabel **`penilaian_interview`** | `id`, `result_link_id` (FK), `test_session_id`, `position_user_id`, `rekomendasi text` (PASSED/NEXT_ROUND/FAILED/NO_SHOW), `catatan text`, `dikirim_pada`, `diubah_pada`; unik `(result_link_id)` — tanpa putaran (T4) |
| tabel **`penilaian_interview_riwayat`** | `id`, `penilaian_id`, `rekomendasi_lama/baru`, `catatan_lama/baru`, `pada`, `dilihat_pada`, `dilihat_oleh_id` (null = belum dilihat HRD) |
| (opsional) `test_sessions.interview_kabar_luar text null` | keterangan "sudah dikabari di luar aplikasi", supaya bisa tampil di Rincian lamaran. Tanpa kolom ini cukup `review_logs`. |

Dampak:
- **`cek:hasil-user`**:
  - `bagianIzin()` mengenal INTERVIEW (tautan lama tetap psikotes + ujian);
  - `sempitkanIzin()` tidak boleh menyisakan tautan berisi INTERVIEW saja tanpa jadwal;
  - masa berlaku ikut proses (murni, sekarang diterima argumen);
  - keterlihatan penilai lain sebelum/sesudah mengirim;
  - penguncian = outcome terisi.
- **`cek:konsistensi`**:
  - penilaian hanya untuk tautan berbagian INTERVIEW;
  - penilai harus user aktif lowongan sesi itu;
  - tidak ada penilaian berubah sesudah `interview_outcome_at`;
  - M per sesi = jumlah tautan INTERVIEW yang tidak dicabut.
- **`docs/peta-dampak.md`**: baris baru "jadwal interview → terbitnya tautan /u", "outcome → kunci penilaian", "nonaktif user → cabut + penilaian tetap tersimpan", dan "ubah jadwal → tautan tidak berganti".
- **Aturan E (data rahasia)**:
  - `/u` tetap tanpa jawaban mentah, kunci, dan kontak kandidat. Penilaian penilai lain hanya menampilkan nama.
  - Email internal berhenti memuat kontak kandidat.
  - **Sekaligus ditutup:** jatuh-balik `invitedEmail` sebagai nama di `/u` dan surat (temuan 0.4) → diganti "Kandidat".
- **`cek:lowongan`** (pemindai jalur `/u` & surat): berkas baru di jalur itu wajib masuk daftarnya.
- **`cek:undangan` / `cek:whatsapp`**: penanda `{{link_formulir}}` wajib di WA interview dan ditolak di jenis lain.

---

## 2. Mockup

Lihat `README.md`. Gambar SEBELUM | SESUDAH per layar ada di `banding/`.

---

## 3. Perbedaan dengan sketsa diskusi, dan alasannya

| Sketsa | Mockup | Alasan |
|---|---|---|
| 5 aspek, skala 1–5, + catatan + rekomendasi Lanjut / Pertimbangkan / Tidak lanjut | Rekomendasi **4 pilihan HRD** (Lolos · Perlu interview lanjutan · Tidak lolos · Kandidat tidak hadir) + catatan | Diminta "mengikuti struktur isian HRD supaya bisa dibandingkan". HRD sendiri tidak punya aspek/skala; kalau user diberi aspek sementara HRD tidak, keduanya tidak bisa dibandingkan. Menambah aspek = keputusan untuk **keduanya** (T1). |
| "Pertimbangkan" | "Perlu interview lanjutan" | Bunyi yang sudah ada di aplikasi. "Pertimbangkan" juga dekat dengan "Cadangan", yang artinya lain. |
| Tombol "Sudah terkirim" (sketsa awal) | Tidak ada | Diminta. Status WA tetap "dibuka". |
| Lembar sebagai halaman baru | Tab baru di `/u` yang sudah ada | Diminta. Komponen, salinan beku, cetak, dan halaman tidak berlaku tetap sama. |
| Saklar WhatsApp di kiri | Urutan saklar tetap Email · WhatsApp · (baru) | Perubahan sekecil mungkin. Bawaan tetap WhatsApp. |
| Pop-up tinjau penilaian baru | Tab di `TinjauHasilTes` yang sudah ada | Komponen yang sama, tanpa jendela baru. |
| Chip saringan "penilaian berubah" | Tidak ada; hanya lencana baris | Tab Hasil interview tidak punya chip sekarang. Isinya kecil; chip baru menambah pola di tab yang belum memakainya. |

## 4. Yang SENGAJA tidak diubah

- Jendela **Tidak lolos** beserta pilihan "Tidak dikabari"-nya.
- Isian jadwal (mulai, lama, tempat, pewawancara, catatan), nomor WA, penegasan penerima email, dan surat ke kandidat lewat email (template + `{{rincian}}`).
- Panel WA: "aplikasi tidak mengirim", pemilih acak, pratinjau tidak bisa disunting, catatan "dibuka".
- `/u`: kepala, pil Untuk/Rahasia, bilah tab, isi tab tes (salinan beku), catatan kaki, footer, cetak, dan halaman tidak berlaku. Tanpa kotak kuning.
- Tautan `/u` lama, termasuk masa berlakunya.
- Surat "Hasil Tes Kandidat" ke user, pengiriman massal hasil, dan izin "Terima hasil".
- Pencatatan hasil wawancara oleh HRD di halaman sesi (isian, aturan wajib, tombol), alasan tidak lolos, dan tab/keadaan corong.
- `.ics`, `uid`/revisi, dan satu email per penerima.
- Template email undangan interview: tidak perlu penanda baru.

## 5. Pertanyaan terbuka untuk HRD

| | Pertanyaan | Usulan bawaan |
|---|---|---|
| **T1** | Penilaian interview cukup **rekomendasi + catatan** seperti isian HRD sekarang? Atau HRD ingin aspek berskala (mis. 5 aspek, 1–5)? Kalau ya, aspeknya apa, dan HRD juga mengisinya? | Rekomendasi + catatan dulu |
| **T2** | Saat undangan interview terkirim, apakah penilai otomatis bisa membaca **hasil psikotes/tes teknis** (sesuai centang "Terima hasil" di Rincian lowongan)? Atau hanya tab Penilaian sampai HRD mengirim hasil sendiri? | Otomatis, mengikuti "Terima hasil" — menggantikan tautan dashboard |
| **T3** | Penilai melihat penilaian penilai lain (nama + rekomendasi + catatan) sesudah mengirim. Jabatan ikut? Apakah **hasil akhir HRD** juga ditampilkan di `/u` setelah dikunci? | Jabatan ya; hasil akhir tidak |
| **T4** | "Perlu interview lanjutan": penilaian putaran berikutnya isian baru (putaran lama tetap terbaca)? | Ya, per putaran |
| **T5** | Perlu lencana "formulir belum diisi / sudah diisi" di baris tab Interview (tanpa tombol)? | Ya, satu lencana netral |
| **T6** | Pengingat email untuk penilai yang belum mengisi: satu kali, 1 hari kerja sesudah interview? Atau tidak usah? | Satu kali |
| **T7** | "Keputusan akhir" untuk masa berlaku = lamaran keluar dari proses (Tidak lolos / Mengundurkan diri / Bergabung), lalu tautan mati **3 hari** kemudian? Cadangan dihitung? | Ya, 3 hari; Cadangan tidak dihitung |
| **T8** | Menghapus "Tidak dikabari" juga menghapus cara **menyimpan jadwal tanpa mengirim apa pun** (dipakai untuk menjadwalkan banyak orang dulu lalu "Kirim undangan" massal). Apakah itu masih dipakai? Kalau ya, usulan: tombol kaki "Simpan jadwalnya saja" tetap ada, terpisah dari saklar. | Tanyakan dulu |
| **T9** | "Sudah dikabari di luar aplikasi" mengirim formulir dengan **template undangan interview yang sama** (jadwal tertulis ikut). Cukup, atau perlu pesan khusus "formulir saja"? | Template yang sama |
| **T10** | Template WA lama ("Versi A") belum memuat tautan formulir. Setuju **ditolak** sampai disunting (HRD menulis kalimatnya sendiri), bukan ditempel otomatis? | Ditolak |
| **T11** | Jendela jadwal kedua di **halaman sesi** (`InterviewPanel`) ikut aturan baru (formulir selalu ikut, saluran sama), atau diganti membuka jendela "Atur jadwal & kirim" yang sama? | Diganti jendela yang sama |
