# Serah terima M3c — perapian tampilan jendela hasil psikotes (24 Oktober 2026)

Perapian tata letak saja: **data, skor, norma, route, dan kalimat tafsir tidak
diubah.** Tanpa migrasi. Belum di-push — naik bersama M1 dalam satu push.

## Keadaan repo

- `main` lokal = `ca52eed` (merge `ui-m3c`, `--no-ff`), **6 commit di depan
  `origin/main` (`f5a3719`)**: serah terima M2a (`629b95c`) + 4 commit M3c +
  merge. Belum di-push.
- Branch `ui-m3c` (`9437fcf`) masih ada (sudah tergabung).
- `ui-reference/` (26 berkas) terhapus di folder kerja, belum di-commit — disengaja,
  user yang meng-commit.
- Worktree sementara `RI-m3c-lama` (server kode lama :3300 untuk uji 05) sudah
  dibuang; `node_modules` asli utuh. Worktree `vercel-hemat` (sesi lain) tidak
  disentuh.
- Staging: data uji UJI-M3C, UJI-PSIKOTES, UJI-M2A, UJI-M4 dibersihkan; data
  user & psikotes kembali ke titik awal (lowongan 1, lamaran 6, user peminta 1,
  surat bukan uji 3, catatan pengaturan 8, riwayat bukan uji 10; sidik psikotes
  sama sepanjang sesi). `dev:staging` mati.

## Isi M3c

| Commit | Isi |
|---|---|
| 9fdc7a6 | Kartu: tabel 20 faktor PAPI (nama area = judul baris; kode · nama · bilah 160px · skor; tinggi rata; nama faktor tanpa garis bawah permanen, hover/fokus + `IconSaring`, tetap `<button>`); "bilah abu-abu…" (PAPI) dan "garis lurus antar sumbu" (Belbin) dibuang; `KALIMAT_IPSATIF` di bawah judul kartu PAPI/Belbin dan di atas grafik DISC (hanya Tinjau hasil); 6b kotak amber PINDAH Kraepelin tidak digambar kalau peringatan engine yang sama sudah tampil (Tinjau hasil, halaman hasil HRD; `/u` tetap); 6c kaki "Tabel konversi" CFIT dibuang di Tinjau hasil |
| c852f76 | Jendela: bilah di bawah tab SATU baris (saklar kiri; versi norma + "Dihitung ulang: cocok" kanan, kalimat lengkap & selisih di tooltip, TIDAK COCOK tetap merah bertulisan); keputusan pindah ke kolom kanan di bawah "Kirim hasil ke user" (lencana · tanggal · nama; "hanya dibaca di tahap ini" = tooltip lencana); spek 07 membaca bentuk singkat + tooltip |
| 1c7b1bb | Bunyi asli "Hanya untuk HRD. Jawaban mentah tidak ikut terkirim ke user." dikembalikan (sempat tertulis ulang tanpa sengaja — ketahuan spek 07) |
| 9437fcf | `uji/m3c/tangkap.spec.ts` (SEBELUM/SESUDAH, 1366 & 1920, Tinjau hasil belum diputuskan & hanya dibaca, `/u`; gambar berdampingan mockup \| SEBELUM \| SESUDAH) + CLAUDE.md tabel "Tampilan hasil psikotes — M3" |

## Keputusan

- Butir 1–5 sesuai prompt M3c. Butir 6: **6b dan 6c disetujui user**; DISC:
  kalimat ipsatif satu baris kecil di atas tiga grafiknya (disetujui).
- Kalimat ipsatif bunyinya sama persis dan tetap menyebut pengecualian CFIT;
  **tidak** dipasang di `/u` (keputusan lama: ipsatif di surat, bukan halaman user).
- Tidak diubah (temuan butir 6): label nilai grafik DISC yang kadang menempel
  garis; tabel CFIT & Kraepelin (tidak ada teks terlipat).
- Selisih dari mockup (aturan A): nama area PAPI judul baris (mockup: kolom
  kiri), "bilah abu-abu…" dibuang (mockup memuatnya), tanpa tautan "buka
  halaman sesi" (keputusan HRD 23 Okt).

## Verifikasi

- `main` sesudah merge: typecheck · `npm run build` (server dev mati) ·
  `vercel-ignore` (`PREVIOUS_SHA=origin/main`) → BUILD · `vercel.json`,
  `next.config.mjs`, `scripts/vercel-ignore.sh` tidak ada di diff.
- Uji psikotes ke dev:staging: **05 lolos** (kalimat tafsir & urutannya sama di
  kode lama :3300 dan baru :3200, termasuk `/u` salinan beku) · **07 lolos**
  (putaran kedua, setelah bunyi kalimat dikembalikan) · **08 lolos**.
- Tangkapan layar: `uji/hasil/tangkap-m3c/sebelum/`, `…/sesudah/`, `…/banding/`
  (30 + 30 + 30 gambar; tidak di-commit — `uji/hasil/` hasil uji).

## Yang terbuka

- Label nilai grafik DISC yang menempel garis (mis. "−0,7") — kosmetik, belum
  dikerjakan.
- M3b (cetak gabungan `/hrd/sessions/[id]/hasil` belum memakai `ProfilHasil`).
- Dari serah terima M2a: G1–G5 (P3), I14, P15, M2b (fungsi durasi, halaman
  Kandidat); "tes bc wa" & "Christo" menunggu dicek HRD.
