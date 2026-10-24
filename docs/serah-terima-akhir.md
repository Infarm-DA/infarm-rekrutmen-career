# Serah terima — sesi gabungan terakhir (24 Oktober 2026)

G (gerbang G1–G5, I14, P15) + M1b + M3b + M2b + putaran kecil 3–8. Branch
`ui-akhir`, digabung ke `main` lokal lewat merge `5e0c9ce` (`--no-ff`), disusul commit dokumen
serah terima (`19c8312` dan pembetulan ini).
**BELUM di-push** — push satu kali dilakukan Anda (lihat "Rencana pemasangan").

## 1. Keadaan repo

| | |
|---|---|
| `origin/main` (produksi sekarang) | `f5a3719` — **titik rollback** |
| `main` lokal | merge `5e0c9ce` + `19c8312` (berkas ini saja, +175 baris) + pembetulan berkas ini — 36 commit di depan `origin/main`; periksa dengan `git rev-list --count origin/main..main` |
| Ikut naik bersama push ini | M3c (`ca52eed`), M1 (`f8d7f33`), hapus `ui-reference/` (`42b5d7d`, K-G), sesi ini |
| Migrasi yang belum di produksi | `20261103090000_dokumen_penyunting` (M1) dan `20261104090000_formulir_berlangkah` (sesi ini) — keduanya hanya menambah |

Commit sesi ini (`ui-akhir`, urut):

| Commit | Isi |
|---|---|
| `0b07353` | G1 — jalan keluar lewat sesi mencatat tahap keluar/cadangan dari tab sebelum aksi |
| `21dd960` | G2 — route jawaban tidak menerima Tidak lolos dan tidak menimpa keputusan |
| `14840ae` | G3+G4 — tautan prescreening & tes teknis hanya dari tab penerbitnya |
| `15ec8df` | G5 — "Pakai lamaran ini" tidak menarik lamaran yang sudah keluar |
| `dccdb07` | I14 — kiriman ulang jawaban Kraepelin yang sama tidak memajukan `answeredAt` |
| `0fa14c1` | P15 — penegasan sebelum pemetaan memindahkan kandidat Lolos CV tanpa jejak |
| `5e5b2f8`…`45bfb94` | M1b-1…5 — migrasi, aturan murni, halaman kandidat berlangkah, tinjauan HRD, penyunting, kartu lowongan ringkas |
| `0783b92` | M3b — cetak gabungan `ProfilHasil`; 9 pola & 4 hal Kraepelin |
| `ee4208e`, `9bf5ab4` | M2b-1/2 — jam kerja & libur, `durasi-tahap.ts`, halaman Kandidat |
| `27c6e0c`, `82fb392`, `4b0b497` | putaran 3–5, 6–7, 8 |
| `0234c45`, `be63d6b` | uji & dokumen |

## 2. Keputusan yang dipakai

| | Keputusan | Catatan |
|---|---|---|
| K-A | 9 pola Kraepelin hanya HRD, terlipat, pola kandidat ditandai | rentang pola tidak bisa disunting; sebutan, interpretasi, pengantar, 4 hal bisa |
| K-B | 4 hal yang dihindari tampil di HRD & `/u` | **pengecualian disengaja**: ikut tampil di tautan `/u` yang sudah terkirim (semua tautan produksi saat ini kiriman uji); salinan beku tidak diubah |
| K-C | jam kerja Senin–Jumat 08.00–17.00 WIB | **belum dikonfirmasi HRD** — `prisma/data/kalender-kerja.json` |
| K-D | libur nasional + cuti bersama SKB 2026/2027 | **belum dikonfirmasi HRD** — berkas yang sama, sumbernya tercatat |
| K-E | batas diam: Inbox 3 · WA 3 · psikotes belum mulai 2 · hasil menunggu keputusan 2 (hari kerja) | berkas yang sama |
| K-F | `hrd@infarm.co.id` bukan data uji | produksi: **1** lamaran beralamat itu — betulkan alamatnya lewat "Ubah data" |
| K-G | `ui-reference/` dihapus di commit tersendiri | `42b5d7d` |
| K-H | tes teknis boleh pilihan ganda, tanpa kunci & skor | membalik keputusan 23 Okt |
| K-I | formulir data diri berlangkah + simpan sementara + lanjut | |
| K-J | kelompok berulang, maksimal N baris (bawaan 5, batas 20) | |
| K-K | Nomor WhatsApp isian baku; koreksi kandidat ditandai; "Pakai nomor ini…" lewat Ubah data | nomor profil psikotes yang berbeda hanya disebut di lencana |
| K-L | kartu lowongan ringkas; pop-up jenjang + posisi + departemen; saklar, Gabungkan, Hapus di Rincian | |
| K-M | nomor soal di `/s/` untuk prescreening & tes teknis | |
| G1 | RESERVE tanpa mengubah status/tab; lencana "dicadangkan di" diperluas | |
| G2 | route menolak Tidak lolos; layar membuka jendela Tidak lolos | daftar pemanggil di bagian 3 |
| G5 | ditolak beserta pesannya | |
| Putaran 8 | ke produksi: ketik ref proyek, atau `--produksi=<ref>`; `--periksa` hanya skrip yang mendukung | `cek:pengaman-skrip` membuktikannya |

**Asumsi yang saya ambil sendiri** (betulkan kalau keliru):

- Waktu HRD ditulis dalam **hari kerja** (1 hari = 9 jam kerja).
- Daftar orang di halaman Kandidat tetap per sesi tes (seperti dulu); "Perjalanan kandidat" membaca lamaran yang tertaut.
- Perlu tindakan & Posisi sekarang **ikut menghitung data uji**, supaya angkanya sama dengan chip Progress rekrutmen; data uji dibuang dari Waktu & Keluar.
- Saringan departemen di halaman Kandidat tidak terbawa ke tautan Progress rekrutmen (halaman itu tidak punya saringan departemen).
- Agregasi waktu menyusun selang di TypeScript (satu aturan, `durasi-tahap.ts`) dari riwayat lamaran yang punya kejadian di periode itu.
- P15 diuji lewat fungsinya (`lolosCvTanpaJejak()`), bukan lewat layar.
- Keputusan prescreening tanpa sesi tes tidak menulis `review_logs` (tidak ada sesi tempat mencatatnya) — jejaknya `riwayat_tahap`.

## 3. G2 — pemanggil route `POST /api/hrd/screening/jawaban/[id]`

| Pemanggil | Untuk Tidak lolos |
|---|---|
| `src/app/hrd/_ui/TinjauJawaban.tsx:109` (dibuka dari `LamaranList`, tindakan TINJAU_PRESCREENING) | tombol **Tidak lolos membuka `JendelaTidakLolos`** (prop `tidakLolos`) — tidak pernah POST TIDAK_LOLOS. Kalau `tidakLolos` tidak tersedia, tombolnya mati beserta sebabnya |
| `LamaranList.tsx:1751`, `TinjauHasilTes.tsx:361` | hanya **GET** (membaca jawaban) |
| TINJAU_FORM | tidak ada lagi di `TINDAKAN_TAB` |

Tidak ada pemanggil yang berakhir galat 409. Diuji `uji/akhir` G2.

## 4. Verifikasi (di `main` lokal; kode sama dengan merge `5e0c9ce`)

| Pemeriksaan | Hasil |
|---|---|
| `npm run typecheck` | bersih |
| `npm run build` | berhasil |
| 24 `cek:*` murni (termasuk `cek:durasi`, `cek:pengaman-skrip`, `cek:screening`, `cek:lowongan`, `cek:tafsir`) | semua exit 0 |
| 6 `verify:*` | **identik huruf per huruf** dengan `origin/main` `f5a3719` |
| `cek:hitung-ulang` (staging) | BERES |
| `cek:konsistensi` staging | BERES |
| `cek:konsistensi` **produksi** (baca saja) | BERES |
| `cek:rls` staging sesudah `staging:migrasi` | BERES |
| simulasi `scripts/vercel-ignore.sh` atas `origin/main` | BUILD |
| `uji/akhir` (G1, G2, G3/G4/G5/P15, I14 + putaran 3, M1b, M3b, K-L, M2b) | 8/8 lolos |
| `uji/m1` | 12/12 lolos |
| `uji/m2a` 01-riwayat | 6/6 lolos |
| `uji/m2a` 02-massal (300 lamaran, dijalankan 24 Okt siang atas `19c8312`) | lolos (14,1 menit). Per permintaan: Input lamaran maks 1,6 dtk · Lolos CV massal ×3 maks 3,6 dtk · ubah paket 2,8 / 2,4 dtk · Tidak lolos massal maks 3,3 dtk — jauh di bawah 60 dtk. Data UJI-M2A dibersihkan; snapshot = `akhir-awal.json` |
| `uji/psikotes` 07 (Jawaban & hitung ulang audit), 08 (halaman hasil) | lolos |
| `uji/psikotes` 05 (kode lama vs baru) | dilewati — butuh `UJI_BASE_LAMA` (server kode lama) |

**Data uji dibersihkan** (awalan UJI-AKHIR, UJI-M1, UJI-M2A, UJI-PSIKOTES, beserta
jenis form uji): sisa 0. Snapshot staging sesudahnya **sama persis** dengan
baseline awal sesi `uji/hasil/akhir-awal.json` (8 sidik psikotes + seluruh
hitungan data user). Pesan "BERUBAH/BERBEDA" dari skrip pembersih membandingkan
dengan `f1f2-awal.json` yang tertimpa di tengah putaran — bukan selisih nyata.

Tidak ada pesan yang terkirim ke kandidat sungguhan; seluruh surat staging ditahan.

## 5. Rencana pemasangan (dijalankan Anda)

Sesudah 17.00 WIB, urut:

1. `npm run db:deploy` — memasang **dua** migrasi (`20261103090000`, `20261104090000`). Keduanya hanya menambah; kode lama tetap jalan sesudahnya.
2. `npm run cek:rls` — wajib BERES.
3. Dari `main`: **push satu kali** (`git push origin main`). Satu build Vercel.
4. Uji asap di produksi:
   - Progress rekrutmen terbuka; tab & angka muncul.
   - Kandidat: Perlu tindakan, Posisi sekarang, Waktu per tahap tampil.
   - Pengaturan lowongan → kartu ringkas, pop-up "Buka lowongan baru", Rincian berisi saklar/Gabungkan/Hapus.
   - Satu hasil Kraepelin: "Hal yang perlu dihindari" + lipatan 9 pola.
   - Cetak gabungan satu sesi (`/hrd/sessions/[id]/hasil`).
5. `npm run cek:konsistensi` (baca saja) — BERES.

**Rollback:** redeploy `f5a3719` dari Vercel (Deployments → Promote). Migrasi tidak
perlu dibatalkan — hanya menambah, dan kode lama tidak membacanya.

## 6. Senin pagi — memeriksa riwayat tahap

Kueri **baca saja** (SQL Editor Supabase produksi), ganti tanggal dengan jam push:

```sql
SELECT keadaan, count(*) AS jumlah
FROM riwayat_tahap
WHERE sumber = 'aksi'
  AND dicatat_pada >= '2026-10-24 10:00:00+00'   -- jam pemasangan (UTC)
GROUP BY keadaan
ORDER BY jumlah DESC;
```

Sebelum push: 0 baris `aksi`, 2.279 baris `perkiraan`. Sesudah HRD bekerja sehari,
yang wajar muncul: `diterima`, `lolos_cv`, `wa_dibuka`, `diputuskan`, `link_terbit`,
`tidak_lolos`. Kalau kosong padahal HRD sudah bekerja, ada aksi yang tidak
mencatat riwayat — `cek:konsistensi` §11 menyebut lamarannya.

## 7. Yang perlu diketahui HRD

- **"Keluar dari proses" berisi banyak "tahap tidak tercatat"** — 1.930 dari 1.937
  lamaran Tidak lolos di produksi tidak punya catatan tahap keluar karena
  ditutup sebelum fitur itu ada. Itu keadaan datanya, bukan kerusakan; angkanya
  akan terisi dari keputusan berikutnya.
- Angka Waktu per tahap baru muncul untuk bagian yang punya minimal 5 data.

### Teks siap diteruskan ke HRD

> Mulai hari ini ada beberapa perubahan di aplikasi rekrutmen:
>
> 1. **Menu Kandidat** sekarang menunjukkan siapa yang perlu dikerjakan (mis.
>    pelamar di Inbox lebih dari 3 hari kerja), posisi semua kandidat per
>    tahap, tahap tempat orang gugur, dan rata-rata lama tiap tahap. Lamaran
>    lama tertulis "tahap tidak tercatat" di bagian gugur — itu wajar.
> 2. **Pengaturan lowongan:** kartunya lebih ringkas. Lowongan baru dibuka lewat
>    tombol "+ Buka lowongan baru". Buka/tutup, Gabungkan, dan Hapus ada di
>    halaman Rincian lowongan.
> 3. **Formulir data diri** diisi kandidat per langkah dan tersimpan sendiri.
>    Bagian seperti riwayat pekerjaan bisa diisi beberapa baris. Formulir memuat
>    Nomor WhatsApp; kalau kandidat mengoreksinya, Anda melihat tanda "kandidat
>    mengoreksi nomor" dan bisa memakainya lewat "Pakai nomor ini…".
> 4. **Tes teknis** boleh memakai soal pilihan ganda (tanpa kunci, tanpa nilai).
> 5. **Hasil Kraepelin** kini memuat "hal yang perlu dihindari saat membaca hasil"
>    dan ringkasan 9 pola (khusus HRD). Cetak hasil gabungan memakai tampilan
>    yang sama dengan jendela Tinjau hasil.
>
> Mohon konfirmasi: jam kerja Senin–Jumat 08.00–17.00 WIB dan daftar libur
> nasional + cuti bersama 2026/2027 dipakai menghitung lama tahap.

## 8. Masih terbuka

- Konfirmasi HRD atas jam kerja (K-C) dan cuti bersama (K-D).
- F4, putaran 9, 10, dan 13 (di luar lingkup sesi ini).
- Peninjauan psikolog atas pola DISC `++++`/`−−−−` (tanpa rumus).
- Sisa peta dampak: P4, P5, P8, P16, I4–I7, S4/S6–S9 (`docs/peta-dampak.md`).
