# Uji end-to-end di Preview Vercel — panduan pemilik

Dasarnya keputusan 6 November 2026, `docs/keputusan-alur-ui-2026-10.md` bagian 9k. Preview memakai
database staging, dan surat benar-benar terkirim, hanya ke alamat di daftar izin.

Deployment Preview terpisah dari Production: alamat produksi tetap menjalankan kode lama, dan variabel
Production tidak ikut berubah selama yang disunting hanya lingkungan Preview.

## 1. Variabel di Vercel → Settings → Environment Variables

Isi untuk lingkungan **Preview** saja, sebaiknya dibatasi ke branch `progress-rekrutmen-ringkas`.
**Jangan menyunting variabel yang berlaku untuk Production.** Kalau satu variabel berlaku untuk "All
Environments", jangan disunting: tambahkan baris baru khusus Preview.

### Diisi

| Variabel | Bentuk nilai | Catatan |
|---|---|---|
| `APP_LINGKUNGAN` | `staging` | |
| `DATABASE_URL` | `postgresql://postgres.urckaf…:<sandi>@aws-0-…pooler.supabase.com:6543/postgres?pgbouncer=true` | sesudah `postgres.` harus berawalan `urckaf` |
| `DIRECT_URL` | `postgresql://postgres.urckaf…:<sandi>@aws-0-…pooler.supabase.com:5432/postgres` | ref yang sama |
| `NEXTAUTH_SECRET` | teks acak minimal 32 huruf | **beda dari produksi** |
| `CANDIDATE_TOKEN_SECRET` | teks acak minimal 32 huruf | **beda dari produksi**. Kalau nilainya baru, link staging lama berhenti berlaku |
| `APP_BASE_URL` | `https://infarm-rekrutmen-git-….vercel.app` | diisi sesudah push pertama, lihat bagian 2 |
| `MAIL_UJI_KIRIM_LANGSUNG` | `true` | huruf kecil, persis |
| `MAIL_UJI_IZIN_TUJUAN` | `anda@contoh.id,hrd.uji@contoh.id` | dipisah koma, tanpa nama. Kosong = semua surat ditahan |
| `MAIL_PENOLAKAN_AKTIF` | `true` | supaya alur penolakan bisa dicoba |
| `SMTP_HOST` | `mail.contoh.id` | akun uji |
| `SMTP_PORT` | `465` | |
| `SMTP_USER` | `uji@contoh.id` | **bukan** `hrd@infarm.co.id` |
| `SMTP_PASSWORD` | sandi akun uji | |
| `SMTP_FROM_NAME` | `Rekrutmen Infarm (UJI)` | |
| `SMTP_FROM_EMAIL` | `uji@contoh.id` | **bukan** `hrd@infarm.co.id` |
| `SMTP_REPLY_TO` | `uji@contoh.id` | boleh kosong; **bukan** `hrd@infarm.co.id` |
| `IMAP_HOST` | `mail.contoh.id` | akun uji |
| `IMAP_PORT` | `993` | |
| `IMAP_USER` | `uji@contoh.id` | **bukan** `hrd@infarm.co.id` |
| `IMAP_PASSWORD` | sandi akun uji | |
| `IMAP_MAILBOX` | `INBOX` | |
| `IMAP_SEJAK` | `2026-11-06` | supaya email lama di kotak uji tidak ikut ditarik |

Alamat `contoh.id` di atas hanya contoh bentuk.

### Dihapus dari Preview

| Variabel | Sebabnya |
|---|---|
| `NEXTAUTH_URL` | nilainya menang atas alamat yang sedang dibuka; tanpa variabel ini Vercel memakai alamat preview |
| `CRON_SECRET` | cron memang mati di Preview |
| `MAIL_ALIHKAN_KE` | diabaikan di Preview, jangan membingungkan |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | hanya untuk gambar CFIT, yang tidak diuji sekarang |

Baris Preview lama yang dibatasi ke branch `staging` sudah tidak berguna, dan branch itu sudah tidak ada
di GitHub. Hapus supaya tidak membingungkan.

## 2. Sesudah Anda memberi izin push

1. Saya push branch `progress-rekrutmen-ringkas`. Vercel membangun Preview.
2. Buka deployment-nya, salin alamat yang memuat nama branch (bentuknya `…-git-…vercel.app`).
3. Isi alamat itu ke `APP_BASE_URL`, lalu tekan **Redeploy** pada deployment yang sama.

Aplikasi **menolak berjalan** kalau database bukan staging, kalau akun email memakai `hrd@infarm.co.id`,
atau kalau `APP_BASE_URL` beralamat produksi. Halaman galat atau build yang gagal dalam keadaan itu memang
yang dimaksud, bukan kerusakan: buka Vercel → Logs, pesannya menyebut variabel mana yang salah.

## 3. Sebelum mulai uji: halaman diagnosis

1. Buka alamat preview, lalu masuk dengan `uji.admin@contoh.test`. Akun ini hanya ada di staging, jadi
   login yang berhasil sudah menjadi bukti pertama.
2. Tekan lencana **Staging** di bilah atas. Halaman **Diagnosis lingkungan** terbuka.
3. Cocokkan:

| Baris | Harus berbunyi |
|---|---|
| Database | `urckaf · staging` |
| Mode surat | Kirim langsung |
| Alamat izin | persis alamat yang Anda isi |
| Alamat pengirim & akun SMTP | akun uji |
| Akun IMAP | akun uji |
| APP_BASE_URL | alamat preview yang sedang dibuka |
| NEXTAUTH_URL, CRON_SECRET | kosong |
| Jenis lingkungan | preview |
| Branch & commit | `progress-rekrutmen-ringkas` dan commit yang di-push |

4. Kotak **Perlu diperiksa** harus kosong. Kalau ada isinya, jangan mulai uji.
5. Coba satu surat ke alamat izin, lalu periksa kotak masuknya. Pengirimnya harus akun uji.
6. Coba satu surat ke `@contoh.test`. Surat itu harus muncul di **Surat belum terkirim** dengan alasan
   di luar daftar izin.

## 4. Deployment Protection + Shareable Link untuk HRD

Di Vercel → Settings → Deployment Protection:

1. **Vercel Authentication** menyala, dengan pilihan **Standard Protection**. Alamat produksi tetap terbuka
   untuk kandidat sungguhan, sedangkan semua alamat preview terkunci.
2. Jangan mematikan proteksi ini selama preview hidup.

Untuk HRD tanpa akun Vercel, buka deployment-nya lalu tekan **Share** untuk membuat Shareable Link.

- Tautan itu membuka preview bagi siapa pun yang memegangnya. Kirim lewat jalur pribadi, dan jangan
  diteruskan.
- Halaman `/t`, `/s`, dan `/u` juga terkunci. Buka Shareable Link lebih dulu di peramban yang sama, baru
  link dari surat. Di jendela penyamaran atau perangkat lain, ulangi dari Shareable Link.
- Kalau tautan berhenti bekerja sesudah Redeploy, buat lagi dari deployment terbaru.
- Password Protection tidak diperlukan.

Akun untuk HRD: `uji.hrd1@contoh.test` atau `uji.hrd2@contoh.test`. Passwordnya `UJI_PASSWORD` di
`.env.staging`; kirim lewat jalur pribadi. User peminta tidak punya akun: tambahkan di Rincian lowongan
dengan alamat dari daftar izin, supaya suratnya sampai. Kalau suratnya tertahan, tombol **Salin tautan** di
panel Kirim hasil menjadi cadangannya.

## 5. Batas uji ini

- **CFIT tidak diuji di Preview.** Gambarnya tidak ada di GitHub. Pilih lowongan tanpa CFIT.
- Surat ke `@contoh.test` ikut ditahan di Preview. Kandidat yang mau menerima surat wajib beralamat dari
  daftar izin.
- Surat yang ditahan karena di luar daftar izin ikut terhitung jatah 150/jam staging, walau tidak berangkat.
- Akun uji di hosting yang sama dengan produksi ikut memakai jatah hosting 200/jam bersama produksi.

## 6. Sesudah uji selesai

1. Hapus deployment Preview di Vercel → Deployments.
2. Cabut Shareable Link.
3. Biarkan Standard Protection menyala.
4. Keluarkan `progress-rekrutmen-ringkas` dari `scripts/vercel-ignore.sh`.
5. Kosongkan variabel Preview `SMTP_PASSWORD` dan `IMAP_PASSWORD`, atau ganti sandi akun ujinya.
