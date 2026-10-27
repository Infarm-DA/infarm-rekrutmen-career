# Mockup versi pesan WhatsApp + rotasi otomatis (27 Oktober 2026)

**Usulan, belum diputuskan HRD.** Gaya, huruf, dan warnanya sama dengan
`docs/mockup/halaman-penunjang/` (Template pesan) dan
`docs/mockup/progress-rekrutmen/LolosCV-KirimWA.dc.html`; cara membaca berkasnya
juga sama (yang dibaca markup di dalam `<x-dc>` beserta `<style>`).

Penanda ditulis sebagai entitas HTML (`&#123;&#123;nama&#125;&#125;`) supaya
tampil apa adanya sebagai `{{nama}}` dengan maupun tanpa runtime mockup.
Nama orang, jumlah pemakaian, dan tanggal adalah **contoh**.

## Daftar layar

| Berkas | Layar |
|---|---|
| `TP-VersiWA-Umum.dc.html` | Template pesan → Undangan psikotes, saluran WhatsApp: daftar versi (berlaku semua lowongan), saklar aktif, penyunting + pratinjau + pemeriksaan per versi. Tidak lolos & Undangan interview memakai bentuk yang sama |
| `TP-VersiWA-Prescreening.dc.html` | Template pesan → Prescreening: pilih lowongan, daftar versi **khusus lowongan itu**, penyunting + pratinjau, dan jendela **"Salin versi dari lowongan lain"** (digambar terbuka) |
| `TP-VersiWA-Prescreening-Ditutup.dc.html` | Prescreening untuk lowongan yang **ditutup**: centang "Tampilkan lowongan ditutup", daftar dikelompokkan Dibuka/Ditutup, keterangan "N kandidat masih berjalan" — versi tetap dirotasi dan bisa disunting |
| `KirimWA-Versi.dc.html` | Jendela kirim prescreening WhatsApp: keterangan rotasi, pratinjau per versi, kolom **Versi** di antrean (bisa diganti per kandidat; yang sudah dibuka terkunci) |

## Aturan yang digambar

- **Email tidak dirotasi** — tetap satu template. Hanya WhatsApp yang punya versi.
- **Psikotes, Tidak lolos, Undangan interview**: versinya berlaku untuk semua
  lowongan. **Prescreening**: versinya per lowongan; lowongan tanpa versi aktif =
  belum bisa dikirimi prescreening (aturan tahap tidak berubah).
- **Rotasi** dipilih saat kandidat masuk antrean WhatsApp: acak berimbang —
  mulai dari versi acak lalu bergiliran, jadi dua pesan berurutan tidak pernah
  sama. Versi terpilih **dicatat per kandidat**; "Buka lagi" dan antrean yang
  dilanjutkan memakai versi yang sama.
- **Hanya versi aktif yang lolos pemeriksaan** ikut dirotasi. Versi yang ditolak
  (mis. `{{link}}` hilang, nama asli tes) tidak bisa diaktifkan; peringatan
  ("24 jam", "mohon tidak diteruskan") boleh dan disebut di kartunya.
- **Salin dari lowongan lain**: versi salinan masuk **nonaktif**; `{{pertanyaan}}`
  dan `{{sow}}` otomatis mengikuti lowongan tujuan, kalimat ketikan tersalin
  apa adanya (diperingatkan).
- **Hapus versi** boleh — riwayat kandidat menyimpan salinan namanya.
- Undangan interview: tanda "default" di `wa_templates` diganti saklar
  "aktif dalam rotasi".

## Asumsi yang masih menunggu jawaban

| | Yang digambar | Alternatif |
|---|---|---|
| Nama versi | huruf otomatis (A, B, C) + judul opsional | judul wajib |
| Batas jumlah | maks. 5 per jenis / per lowongan | lain |
| Ganti versi per kandidat | boleh, di kolom Versi jendela kirim | rotasi dipaksa |
