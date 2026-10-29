# Checklist deploy perbaikan psikotes (branch `fix/bug-audit`)

**0. Waktu.** Pilih saat TIDAK ada kandidat yang sedang tes atau membuka halaman tes. Jalankan di Supabase SQL Editor produksi:
```sql
SELECT COUNT(*) AS sedang_tes FROM test_attempts WHERE status = 'IN_PROGRESS';
SELECT COUNT(*) AS buka_30_menit FROM test_sessions WHERE last_access_at > now() - interval '30 minutes';
```
Harus **0 dan 0**. Kalau tidak, tunggu.

**1. Cek pra-deploy.** Jalankan bagian "SEBELUM" di `docs/sql/cek-duplikat-sebelum-indeks-unik.sql` (Q1, Q2). Keduanya harus **0 baris**. Kalau ada baris, BERHENTI dan kirim hasilnya ke pengembang.

**2. Migrasi** (laptop, `.env` = produksi): `npm run db:deploy`. Harus berbunyi *"applied"* untuk `20261109090000_indeks_unik_sesi` dan `20261109100000_pengaman_audit`. Lalu `npm run cek:rls`, yang harus **BERES**.

**3. Cek pasca-migrasi.** Jalankan bagian "SESUDAH" di berkas SQL yang sama: Q3 = **0**, Q4 = **0**, Q5 `rls_menyala = true`.

**4. Deploy kode.** Merge `fix/bug-audit` ke `main`, lalu push. Vercel otomatis membangun `main`. Tunggu status **Ready** di dashboard Vercel (±3–5 menit).

**5. Uji cepat di produksi (10 menit)** dengan alamat email internal sendiri, bukan kandidat:
- Login HRD, buka Progress rekrutmen: tampil normal.
- Input lamaran → Ketik manual, tahap Psikotes, email sendiri → link terkirim ke email itu.
- Buka link di ponsel: isi data diri → Mulai satu tes PAPI, jawab beberapa soal, lalu tutup tab dan buka lagi; jawaban tetap ada.
- Mulai Kraepelin, jawab ±10 soal → aba-aba & tombol PINDAH jalan. Matikan wifi 5 detik lalu nyalakan: pesan koneksi muncul lalu hilang, jawaban tetap tersimpan.
- Batalkan sesi uji itu dari halaman sesi (Batalkan), dan tandai lamaran uji Tidak lolos tanpa kabar.

**6. Rollback kalau ada masalah.** Di Vercel → Deployments → deployment sebelumnya → **Promote to Production** (±1 menit, tanpa build).
- **Migrasi TIDAK perlu dibatalkan.** Isinya hanya menambah kolom, tabel, dan indeks; kode lama mengabaikannya. Satu-satunya efek: klik ganda yang dulu membuat sesi/attempt ganda kini ditolak database.
- Jangan menjalankan `prisma migrate reset` / `db:migrate`.

**Kandidat yang sedang tes saat deploy:**
- Attempt yang sudah berjalan tetap memakai aturan lama (urutan Kraepelin tidak dipaksa), dan jawaban tetap tersimpan.
- **Risiko:** kandidat yang membuka petunjuk Kraepelin SEBELUM deploy lalu menekan Mulai SESUDAHNYA. Halaman lamanya mengirim jawaban serentak, server baru menolak yang tidak berurutan, dan sebagian jawabannya bisa hilang. Karena itu langkah 0 wajib. Kalau terlanjur, minta kandidat **memuat ulang halaman** sebelum menekan Mulai.
