# Membersihkan data uji E2E 9j (STAGING)

Data uji sengaja dibiarkan di staging sampai pemilik memutuskan. Semua lowongan dan
kandidatnya berawalan `UJI-E2E —`, semua alamatnya `uji-e2e.*@contoh.test`.

Lihat dulu berapa baris yang akan terhapus (tidak menulis apa pun):

```bash
STAGING_ENV_BERKAS=.env.staging.audit UJI_AWALAN="UJI-E2E —" UJI_EMAIL="uji-e2e." npx tsx uji/f1f2/bersihkan.ts
```

Lalu hapus (satu transaksi; psikotes dan data lain tidak disentuh):

```bash
STAGING_ENV_BERKAS=.env.staging.audit UJI_AWALAN="UJI-E2E —" UJI_EMAIL="uji-e2e." npx tsx uji/f1f2/bersihkan.ts --hapus
```

Sesudah itu `uji/hasil/e2e/data-*.json` tidak berlaku lagi — hapus berkasnya, supaya putaran
berikutnya membuat lowongan baru.

Yang TIDAK ikut terhapus: kandidat `Contoh SS …` dari `uji/screenshot/isi-data.ts`
(katalog screenshot, awalannya lain), dan data dari spek lama (`UJI-PB —`, `UJI-M2A —`, dll.).
