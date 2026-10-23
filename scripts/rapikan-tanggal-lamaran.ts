import { pastikanSasaran } from './_sasaran';
// Pengaman produksi (23 Oktober 2026) — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: process.argv.includes('--tulis') });
/**
 * Merapikan `applications.received_at` yang tersimpan sebagai TENGAH MALAM UTC.
 *
 *   npm run rapikan:tanggal            lihat rencananya, TANPA menyimpan
 *   npm run rapikan:tanggal -- --tulis benar-benar menyimpan
 *
 * ## Apa yang salah
 *
 * Tanggal yang diketik HRD dulu dirakit lewat `new Date(y, m, d)` — tengah malam
 * menurut **zona mesin yang menjalankannya**. Vercel berjam UTC, jadi yang
 * tersimpan 00.00 UTC, dan 00.00 UTC persis sama dengan **07.00 WIB**. Itulah
 * sebabnya seluruh lamaran ketikan tampak masuk pada jam yang sama.
 *
 * Sejak 4 September 2026 `bacaTanggal()` memasang zonanya tegas, jadi lamaran
 * baru tidak lagi bisa jatuh ke jam yang keliru. Skrip ini untuk baris yang
 * terlanjur ada.
 *
 * Sejak 7 September 2026 jamnya bahkan bukan 00.00 lagi melainkan JAM SIMPAN
 * (`tanggalWibJamSimpan()`), atas permintaan HRD — "00.00" di kolom Diterima
 * terbaca sebagai jam sungguhan yang mustahil. Itu membuat skrip ini makin
 * aman: baris baru membawa jam dan milidetik sungguhan, jadi mustahil tersaring
 * oleh penanda `00:00:00.000` di bawah.
 *
 * ## Yang disentuh, dan kenapa cuma itu
 *
 * HANYA baris yang jam UTC-nya tepat `00:00:00.000`. Itu tanda pasti bahwa
 * nilainya berasal dari tanggal tanpa jam yang dirakit di mesin ber-UTC:
 *
 *   - Lamaran EMAIL membawa jam sungguhan dari pesannya — mustahil jatuh persis
 *     pada milidetik nol.
 *   - Baris yang dirakit di laptop ber-WIB sudah tersimpan sebagai 17.00 UTC
 *     (= 00.00 WIB), jadi ia sudah benar dan tidak ikut tersaring.
 *
 * Pergeserannya **tepat −7 jam**, bukan "dibulatkan ke tengah malam": yang
 * dituju awal hari WIB pada TANGGAL YANG SAMA seperti yang selama ini terbaca
 * di layar. Membulatkan ke tengah malam UTC justru mengembalikan keadaan semula.
 *
 * Aman diulang: setelah dijalankan sekali, tidak ada lagi baris yang jam
 * UTC-nya nol, jadi jalan kedua tidak menemukan apa pun.
 */

import { PrismaClient } from '@prisma/client';

const TULIS = process.argv.includes('--tulis');
const GESER_MS = 7 * 60 * 60 * 1000;

const wib = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);

/** Tengah malam UTC — penanda tanggal tanpa jam yang dirakit di mesin ber-UTC. */
function tengahMalamUtc(d: Date): boolean {
  return (
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  );
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const semua = await prisma.application.findMany({
      select: {
        id: true,
        applicantName: true,
        applicantEmail: true,
        source: true,
        receivedAt: true,
      },
      orderBy: { receivedAt: 'asc' },
    });

    const kena = semua.filter((a) => tengahMalamUtc(a.receivedAt));

    console.log(`${semua.length} lamaran diperiksa, ${kena.length} perlu dirapikan.\n`);
    if (kena.length === 0) {
      console.log('Tidak ada yang tersimpan sebagai tengah malam UTC. Tidak ada yang diubah.');
      return;
    }

    for (const a of kena) {
      const baru = new Date(a.receivedAt.getTime() - GESER_MS);
      console.log(
        `  ${(a.applicantName ?? a.applicantEmail).slice(0, 26).padEnd(27)} ${a.source.padEnd(10)} ` +
          `${wib(a.receivedAt)}  ->  ${wib(baru)}`,
      );
    }

    /**
     * Tanggal WIB-nya TIDAK boleh berubah. Yang dibetulkan jamnya, bukan
     * harinya — kalau harinya ikut bergeser, penanda "diam N hari" dan lama
     * proses per lowongan jadi salah satu hari untuk setiap baris ini.
     */
    const hariBerubah = kena.filter((a) => {
      const hari = (d: Date) =>
        new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
      return hari(a.receivedAt) !== hari(new Date(a.receivedAt.getTime() - GESER_MS));
    });
    if (hariBerubah.length > 0) {
      console.error(
        `\nDIBATALKAN: ${hariBerubah.length} baris berpindah HARI, bukan cuma jam. ` +
          'Itu bukan yang dimaksud skrip ini — periksa dulu sebelum melanjutkan.',
      );
      process.exitCode = 1;
      return;
    }

    if (!TULIS) {
      console.log('\nBELUM DISIMPAN. Ulangi dengan: npm run rapikan:tanggal -- --tulis');
      return;
    }

    await prisma.$transaction(
      kena.map((a) =>
        prisma.application.update({
          where: { id: a.id },
          data: { receivedAt: new Date(a.receivedAt.getTime() - GESER_MS) },
        }),
      ),
    );

    const sisa = (
      await prisma.application.findMany({ select: { receivedAt: true } })
    ).filter((a) => tengahMalamUtc(a.receivedAt)).length;

    console.log(`\n${kena.length} baris dirapikan. Sisa yang masih tengah malam UTC: ${sisa}.`);
    if (sisa > 0) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
