import { bacaWaktuWib, buatIcs, uidInterview, untukKotakIsian, tulisWaktuWib } from '../src/lib/kalender';

/**
 * Memeriksa pembuat undangan kalender.
 *
 *   npm run cek:jadwal
 *
 * TIDAK menyentuh database dan tidak mengirim apa pun.
 *
 * Dibuat karena dua kesalahan di sini tidak menimbulkan error sama sekali, tapi
 * merusak hal yang paling penting:
 *
 *   - Salah zona waktu. Server Vercel berjalan di UTC. "14:00" yang tidak diberi
 *     keterangan zona akan tersimpan sebagai jam 21:00 WIB, dan kandidat datang
 *     tujuh jam meleset. Tidak ada yang gagal — hanya jamnya yang salah.
 *   - Tanda baca yang tidak dilindungi. Koma pada nama pewawancara memisahkan
 *     nilai di format ini, dan satu koma sudah cukup membuat seluruh undangan
 *     ditolak aplikasi kalender tanpa pesan apa pun.
 */

let gagal = 0;

function periksa(nama: string, benar: boolean, keterangan?: string) {
  console.log(`  ${benar ? '[ OK ]' : '[GAGAL]'} ${nama}`);
  if (!benar) {
    gagal += 1;
    if (keterangan) console.log(`         ${keterangan}`);
  }
}

console.log('\nZona waktu\n');

// 20 Agustus 2026 pukul 14:00 WIB = 07:00 UTC.
const wib = bacaWaktuWib('2026-08-20T14:00');
periksa('14:00 WIB terbaca sebagai 07:00 UTC', wib?.toISOString() === '2026-08-20T07:00:00.000Z', `dapat ${wib?.toISOString()}`);

periksa('kembali ke kotak isian tanpa bergeser', wib !== null && untukKotakIsian(wib) === '2026-08-20T14:00', wib ? untukKotakIsian(wib) : 'null');

periksa('teks untuk manusia menyebut WIB', wib !== null && tulisWaktuWib(wib).includes('WIB'));

// Lewat tengah malam WIB — tanggalnya berbeda antara WIB dan UTC.
const dini = bacaWaktuWib('2026-08-20T06:00');
periksa('06:00 WIB = 23:00 UTC hari sebelumnya', dini?.toISOString() === '2026-08-19T23:00:00.000Z', `dapat ${dini?.toISOString()}`);

periksa('tengah malam WIB kembali sebagai 00:00', (() => {
  const t = bacaWaktuWib('2026-08-20T00:00');
  return t !== null && untukKotakIsian(t) === '2026-08-20T00:00';
})());

periksa('isian ngawur ditolak', bacaWaktuWib('20 Agustus 2026') === null);
// BUG-021: tanggal/jam yang tidak ada ditolak, bukan digeser diam-diam.
periksa('31 Februari ditolak (bukan 3 Maret)', bacaWaktuWib('2026-02-31T10:00') === null);
periksa('29 Februari tahun bukan kabisat ditolak', bacaWaktuWib('2026-02-29T10:00') === null);
periksa('29 Februari tahun kabisat diterima', bacaWaktuWib('2028-02-29T10:00')?.toISOString() === '2028-02-29T03:00:00.000Z');
periksa('T24:00 ditolak (bukan hari berikutnya)', bacaWaktuWib('2026-08-20T24:00') === null);
periksa('23:59 tetap diterima', bacaWaktuWib('2026-08-20T23:59')?.toISOString() === '2026-08-20T16:59:00.000Z');
periksa('isian kosong ditolak', bacaWaktuWib('') === null);

console.log('\nBerkas undangan\n');

const ics = buatIcs({
  uid: uidInterview('sesi-uji', 'infarm.co.id'),
  revisi: 0,
  judul: 'Interview Data Analyst — Infarm',
  mulai: wib!,
  menit: 60,
  lokasi: 'Kantor Infarm, Jl. Contoh No. 1; lantai 2',
  keterangan: 'Mohon membawa ijazah.\nDatang 15 menit lebih awal.',
  penyelenggara: { nama: 'Rekrutmen Infarm', email: 'hrd@infarm.co.id' },
  peserta: [
    { nama: 'Ainur Risma, S.Kom.', email: 'ainur@contoh.com' },
    { email: 'manajer@infarm.co.id' },
  ],
});

/**
 * Menyambung kembali baris yang dilipat, persis seperti yang dilakukan aplikasi
 * kalender sebelum membaca isinya: CRLF yang diikuti satu spasi dibuang.
 *
 * Perlu di sini karena alamat email yang panjang memang terpotong di tengah —
 * itu sah, dan memeriksa berkasnya apa adanya justru menguji hal yang salah.
 */
const utuh = ics.replace(/\r\n /g, '');

periksa('ditandai sebagai undangan yang minta jawaban', ics.includes('METHOD:REQUEST'));
periksa('jam mulai dalam UTC', ics.includes('DTSTART:20260820T070000Z'));
periksa('jam selesai 60 menit sesudahnya', ics.includes('DTEND:20260820T080000Z'));
periksa('kandidat tercatat sebagai peserta', utuh.includes('mailto:ainur@contoh.com'));
periksa(
  'pewawancara tercatat sebagai peserta',
  utuh.includes('mailto:manajer@infarm.co.id'),
  'alamat yang panjang boleh terpotong antarbaris, tapi harus utuh lagi setelah disambung',
);
periksa('jawaban kandidat diminta', utuh.includes('RSVP=TRUE'));

periksa(
  'koma pada nama peserta dilindungi (nilai parameter berkutip, RFC 5545 3.2)',
  utuh.includes('CN="Ainur Risma, S.Kom."'),
  'nama dengan koma akan memecah barisnya kalau tidak dilindungi',
);
{
  // BUG-025: CR tunggal & titik dua di nama tidak boleh memecah berkasnya.
  const jahat = buatIcs({
    uid: 'u@contoh.test',
    revisi: 0,
    judul: 'Interview',
    mulai: new Date('2026-11-01T03:00:00Z'),
    menit: 60,
    lokasi: 'Kantor\rDTSTART:20000101T000000Z',
    penyelenggara: { nama: 'HRD "Infarm"', email: 'hrd@contoh.test' },
    peserta: [{ nama: 'Budi: HRD', email: 'budi@contoh.test' }],
  });
  const brs = jahat.replace(/\r\n /g, '').split('\r\n');
  periksa('CR tunggal tidak lolos ke berkas', !/\r(?!\n)/.test(jahat));
  periksa('hanya satu baris DTSTART', brs.filter((b) => b.startsWith('DTSTART')).length === 1);
  periksa('CN bertitik dua dikutip, mailto utuh', brs.some((b) => b.startsWith('ATTENDEE;CN="Budi: HRD";') && b.endsWith(':mailto:budi@contoh.test')));
  periksa('tanda kutip di nama dibuang dari parameter', brs.some((b) => b.startsWith('ORGANIZER;CN="HRD Infarm":mailto:')));
}
periksa(
  'titik koma pada alamat dilindungi',
  utuh.includes('No. 1\\; lantai 2'),
  'titik koma memisahkan nilai di format ini',
);
periksa(
  'baris baru pada catatan jadi \\n harfiah',
  utuh.includes('ijazah.\\nDatang'),
  'baris baru sungguhan memutus properti dan merusak berkasnya',
);

periksa('setiap baris berakhir CRLF', !/[^\r]\n/.test(ics), 'sebagian aplikasi kalender menolak berkas yang hanya memakai LF');

periksa(
  'baris panjang dilipat di bawah 76 oktet',
  ics.split('\r\n').every((b) => Buffer.from(b, 'utf8').length <= 75),
  ics.split('\r\n').find((b) => Buffer.from(b, 'utf8').length > 75),
);

console.log('\nPerubahan jadwal\n');

const revisi = buatIcs({
  uid: uidInterview('sesi-uji', 'infarm.co.id'),
  revisi: 1,
  judul: 'Interview Data Analyst — Infarm',
  mulai: bacaWaktuWib('2026-08-21T10:00')!,
  menit: 45,
  penyelenggara: { nama: 'Rekrutmen Infarm', email: 'hrd@infarm.co.id' },
  peserta: [{ email: 'ainur@contoh.com' }],
});

periksa(
  'penanda acara tidak berubah',
  revisi.replace(/\r\n /g, '').includes('UID:interview-sesi-uji@infarm.co.id') &&
    utuh.includes('UID:interview-sesi-uji@infarm.co.id'),
  'kalau penandanya berganti, kalender kandidat menambah acara kedua alih-alih menimpa',
);
periksa('nomor revisi naik', revisi.includes('SEQUENCE:1'));
periksa('jam baru dipakai', revisi.includes('DTSTART:20260821T030000Z'));

console.log('\nContoh isi berkas:\n');
console.log(
  ics
    .split('\r\n')
    .map((b) => `  ${b}`)
    .join('\n'),
);

if (gagal > 0) {
  console.log(`\n${gagal} pemeriksaan GAGAL.\n`);
  process.exit(1);
}
console.log('\nSemua pemeriksaan lulus.\n');
