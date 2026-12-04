import { bacaWaktuWib, buatIcs, uidInterview, untukKotakIsian, tulisWaktuWib } from '../src/lib/kalender';
import { kalimatKirimSekarang, periksaTempat, ringkasJatah, susunJamBerurutan, teksSaluran } from '../src/lib/jadwal-massal';
import { KALIMAT_JAM_LAMPAU, PESAN_JAM_LEWAT, periksaJamInterview } from '../src/lib/jadwal-lampau';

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

// ── Jendela jadwal 9j (Tahap 5–6): jam berurutan, tempat, jatah, saluran ──
{
  const r = susunJamBerurutan({ tanggal: '2026-11-10', jam: '09:00', tiapMenit: 60, jumlah: 3 });
  periksa('jam berurutan: 09.00, 10.00, 11.00', r.ok && r.waktu.join() === '2026-11-10T09:00,2026-11-10T10:00,2026-11-10T11:00');
  const r2 = susunJamBerurutan({ tanggal: '2026-11-10', jam: '22:30', tiapMenit: 45, jumlah: 3 });
  periksa('jam berurutan: melewati tengah malam DITOLAK, menyebut kandidat ke berapa', !r2.ok && r2.sebab.includes('ke-3'));
  periksa('jam berurutan: 23.15 tepat sebelum tengah malam boleh', susunJamBerurutan({ tanggal: '2026-11-10', jam: '22:30', tiapMenit: 45, jumlah: 2 }).ok);
  periksa('jam berurutan: tanpa tanggal ditolak', !susunJamBerurutan({ tanggal: '', jam: '09:00', tiapMenit: 60, jumlah: 1 }).ok);
  periksa('jam berurutan: jarak 0 ditolak', !susunJamBerurutan({ tanggal: '2026-11-10', jam: '09:00', tiapMenit: 0, jumlah: 2 }).ok);

  const on = periksaTempat('ONLINE', 'meet.google.com/abc-defg-hij');
  periksa('Online: link dilengkapi https://', on.ok && on.lokasi === 'https://meet.google.com/abc-defg-hij');
  periksa('Online: bukan link ditolak', !periksaTempat('ONLINE', 'Ruang Rapat 2').ok);
  periksa('Online: javascript: ditolak', !periksaTempat('ONLINE', 'javascript:alert(1)').ok);
  periksa('Online: kosong ditolak', !periksaTempat('ONLINE', '  ').ok);
  periksa('Offline: lokasi apa adanya', (() => { const o = periksaTempat('OFFLINE', ' Kantor Infarm Bogor '); return o.ok && o.lokasi === 'Kantor Infarm Bogor'; })());
  periksa('Offline: kosong ditolak', !periksaTempat('OFFLINE', '').ok);

  periksa('jatah: kalimat "akan mengirim N surat, sisa jatah M per jam"', ringkasJatah(3, 140).teks === 'Akan mengirim 3 surat, sisa jatah 140 per jam.' && ringkasJatah(3, 140).boleh);
  periksa('jatah: N > M ditolak dengan saran membagi', !ringkasJatah(12, 5).boleh && ringkasJatah(12, 5).teks.includes('Bagi pilihannya'));
  // Ringkasan penerima (3 Desember 2026, mockup RingkasanPenerima) — kalimat persis mockup.
  const k1 = kalimatKirimSekarang({ kandidat: ['Ani'], saluran: 'EMAIL', formLewat: 'WHATSAPP', penilai: ['Budi', 'Citra'], jumlahSurat: 3, sisa: 142 });
  periksa('ringkasan: 1 kandidat email', JSON.stringify(k1) === JSON.stringify({ boleh: true, tebal: 'Kirim sekarang?', baris1: 'Email undangan ke Ani · undangan kalender ke Budi dan Citra · salinan HRD.', baris2: 'Surat yang sudah terkirim tidak bisa ditarik. Sisa jatah 142 per jam.' }));
  const k5 = kalimatKirimSekarang({ kandidat: ['A', 'B', 'C', 'D', 'E'], saluran: 'EMAIL', formLewat: 'WHATSAPP', penilai: ['Budi', 'Citra'], jumlahSurat: 15, sisa: 142 });
  periksa('ringkasan: 5 kandidat', k5.boleh && k5.baris1 === 'Email undangan ke 5 kandidat · undangan kalender ke Budi dan Citra (5 per orang) · salinan HRD.' && k5.baris2 === 'Surat yang sudah terkirim tidak bisa ditarik. Akan mengirim 15 surat, sisa jatah 142 per jam.');
  const kw = kalimatKirimSekarang({ kandidat: ['Ani'], saluran: 'WHATSAPP', formLewat: 'WHATSAPP', penilai: ['Budi', 'Citra'], jumlahSurat: 2, sisa: 142 });
  periksa('ringkasan: WhatsApp', kw.boleh && kw.baris1 === 'Undangan kalender ke Budi dan Citra · salinan HRD. Pesan untuk Ani masuk antrean WhatsApp.');
  const kk = kalimatKirimSekarang({ kandidat: ['A'], saluran: 'EMAIL', formLewat: 'WHATSAPP', penilai: ['B'], jumlahSurat: 160, sisa: 142 });
  periksa('ringkasan: jatah kurang = kalimat lama', !kk.boleh && kk.teks === ringkasJatah(160, 142).teks);
  periksa('jatah: tepat sama boleh', ringkasJatah(5, 5).boleh);
  // Jadwalkan ulang (putaran 3): kalimat yang sama, nama suratnya "perubahan jadwal".
  const ku = kalimatKirimSekarang({ kandidat: ['Ani'], saluran: 'EMAIL', formLewat: 'WHATSAPP', penilai: ['Budi'], jumlahSurat: 2, sisa: 142, surat: 'perubahan' });
  periksa('jadwal ulang: kalimat Kirim sekarang? + perubahan jadwal', JSON.stringify(ku) === JSON.stringify({ boleh: true, tebal: 'Kirim sekarang?', baris1: 'Email perubahan jadwal ke Ani · undangan kalender ke Budi · salinan HRD.', baris2: 'Surat yang sudah terkirim tidak bisa ditarik. Sisa jatah 142 per jam.' }));
  const kul = kalimatKirimSekarang({ kandidat: ['Ani'], saluran: 'LUAR', formLewat: 'WHATSAPP', penilai: ['Budi'], jumlahSurat: 1, sisa: 142, surat: 'perubahan' });
  periksa('jadwal ulang: di luar aplikasi → link formulir lewat antrean WhatsApp', kul.boleh && kul.baris1 === 'Undangan kalender ke Budi · salinan HRD. Pesan link formulir untuk Ani masuk antrean WhatsApp.');
  const kuk = kalimatKirimSekarang({ kandidat: ['Ani'], saluran: 'EMAIL', formLewat: 'WHATSAPP', penilai: ['Budi'], jumlahSurat: 2, sisa: 1, surat: 'perubahan' });
  periksa('jadwal ulang: jatah kurang = kalimat lama', !kuk.boleh && kuk.teks === ringkasJatah(2, 1).teks);
  // Kaki jendela jadwal ulang memakai fungsi itu (bukan ringkasJatah langsung).
  {
    const src = (require('node:fs') as typeof import('node:fs')).readFileSync('src/app/hrd/_ui/JendelaJadwalUlang.tsx', 'utf8');
    periksa('jadwal ulang: kaki memakai kalimatKirimSekarang + "Ya, kirim"', src.includes("surat: 'perubahan'") && src.includes('Ya, kirim') && !src.includes('Ya, lanjutkan'));
  }

  periksa('saluran: tiga keterangan baris', [teksSaluran('EMAIL'), teksSaluran('WHATSAPP'), teksSaluran('LUAR'), teksSaluran(null)].join('|') ===
    'Undangan terkirim · Email|Undangan dibuka · WhatsApp|Dikabari di luar aplikasi|');
}

// ── Server jadwal 9j: saluran (B4), jadwalkan ulang satu transaksi, jatah gabungan ──
{
  const { readFileSync } = require('node:fs') as typeof import('node:fs');
  const ses = readFileSync('src/lib/sessions.ts', 'utf8');
  const fnJadwal = ses.slice(ses.indexOf('export async function setJadwalInterview('), ses.indexOf('return q.testSession.update({', ses.indexOf('export async function setJadwalInterview(')) + 1200);
  periksa('jadwal ulang: jadwal lama ke riwayat DI transaksi yang sama (q.)', fnJadwal.includes('await q.jadwalInterviewRiwayat.create(') && fnJadwal.includes('tidakHadir: tidakHadirSesi(session)'));
  periksa('jadwal ulang: tanda tidak hadir dihapus (tidakHadirDihapusPada = sekarang)', fnJadwal.includes('tidakHadirPada: null, tidakHadirOlehId: null, tidakHadirDihapusPada: new Date()'));
  periksa('jadwal baru: saluran undangan lama dikosongkan', fnJadwal.includes('undanganSaluran: null,'));
  const und = readFileSync('src/lib/undangan-interview.ts', 'utf8');
  periksa('B4: EMAIL dicatat hanya kalau surat kandidat TERKIRIM', /if \(hasil\.kandidat\?\.terkirim\) \{[\s\S]{0,200}undanganSaluran: 'EMAIL'/.test(und));
  const wa = readFileSync('src/app/api/hrd/sessions/[sessionId]/wa-interview/route.ts', 'utf8');
  const ai = readFileSync('src/lib/antrean-interview.ts', 'utf8');
  periksa('B4: WHATSAPP dicatat saat WhatsApp DIBUKA (panel sesi)', wa.includes('await catatInterviewDibuka('));
  periksa('B4: "dibuka" tidak menimpa LUAR', /export async function catatInterviewDibuka[\s\S]{0,900}undanganSaluran === 'LUAR'\) return;[\s\S]{0,200}undanganSaluran: 'WHATSAPP'/.test(ai));
  // Antrean WhatsApp interview DISIMPAN server (keputusan 5 November 2026).
  periksa('antrean interview: disiapkan = DISIAPKAN_WA, teks TIDAK disimpan', /export async function siapkanAntreanInterview[\s\S]{0,900}isi: '',[\s\S]{0,60}status: StatusKiriman\.DISIAPKAN_WA/.test(ai));
  periksa('antrean interview: disiapkan TIDAK menulis saluran', !/export async function siapkanAntreanInterview[\s\S]{0,1200}undanganSaluran/.test(ai.slice(0, ai.indexOf('export async function pesanInterviewWa'))));
  const kmA = readFileSync('src/lib/kiriman.ts', 'utf8');
  periksa('antrean interview: butir basi kalau undangan sudah lewat email sesudahnya', kmA.includes("if (sesi.undanganSaluran === 'EMAIL' && sesi.undanganPada && sesi.undanganPada > b.pada)"));
  const kr = readFileSync('src/app/api/hrd/kiriman/route.ts', 'utf8');
  periksa('antrean interview: DIBUKA_WA mencatat saluran lewat catatInterviewDibuka', /butir\.jenis === 'UNDANGAN_INTERVIEW' && butir\.testSessionId\) \{\s*await catatInterviewDibuka\(/.test(kr));
  const rs = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  periksa('B4: LUAR dicatat sesudah pengiriman formulir', rs.includes("if (kabar === 'LUAR') await catatSaluranUndangan(params.sessionId, 'LUAR');"));
  periksa('jenis Online/Offline diperiksa periksaTempat() di route sesi', rs.includes("const tempat = periksaTempat(body.jenis, body.lokasi ?? '');"));
  const rl = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  periksa('jenis Online/Offline diperiksa juga di jalur tanpa psikotes', rl.includes("const tempat = periksaTempat(body.jenis, body.lokasi ?? '');"));
  const km = readFileSync('src/lib/kiriman.ts', 'utf8');
  periksa('jatah email menghitung semua surat dari mail_delivery, kecuali yang tertahan', km.includes('prisma.mailDelivery.findMany') && km.includes("OR: [{ sebab: null }, { sebab: 'GAGAL' }]") && km.includes('jamJatahLonggar(await waktuEmailSejamIni())'));
}

// ── Tahap 8: pembatalan kalender penilai (9j butir 11) ──
{
  const { readFileSync } = require('node:fs') as typeof import('node:fs');
  const ml = readFileSync('src/lib/mailer.ts', 'utf8');
  const fn = ml.slice(ml.indexOf('export async function kirimPembatalanInterview('), ml.indexOf('function gabungHasil('));
  periksa('pembatalan: berkas kalender CANCEL dengan penanda acara yang sama', fn.includes('dibatalkan: true') && fn.includes("metode: 'CANCEL'") && fn.includes('uid: args.uid'));
  periksa('pembatalan: satu pesan satu penerima', fn.includes('for (const ke of args.ke)'));
  const icsBatal = buatIcs({
    uid: 'uji@infarm', revisi: 3, judul: 'Interview', mulai: new Date('2026-11-12T06:00:00Z'), menit: 60,
    penyelenggara: { nama: 'HRD', email: 'hrd@contoh.test' }, peserta: [{ email: 'penilai@contoh.test' }], dibatalkan: true,
  });
  periksa('pembatalan: berkas berisi METHOD:CANCEL + STATUS:CANCELLED + revisi', icsBatal.includes('METHOD:CANCEL') && icsBatal.includes('STATUS:CANCELLED') && icsBatal.includes('SEQUENCE:3') && icsBatal.includes('UID:uji@infarm'));
  periksa('pembatalan: alasan keluar tidak disebut di surat', !/alasan/i.test(fn.slice(fn.indexOf('const teks'), fn.indexOf('const hasil'))));
  const pb = readFileSync('src/lib/pembatalan-interview.ts', 'utf8');
  periksa('pembatalan: hanya interview yang BELUM berlangsung', pb.includes("if (sesi.interviewAt.getTime() <= sekarang.getTime()) return kosong('interviewnya sudah berlangsung');"));
  periksa('pembatalan: hanya kalau undangan penilai pernah TERKIRIM (bukan status terakhir)', pb.includes('jenis: JenisSurat.JADWAL_INTERVIEW_INTERNAL, terkirimPada: { not: null }'));
  periksa('pembatalan: tidak dikirim dua kali sesudah undangan terakhir', pb.includes('terakhirDicoba: { gte: undangan.terkirimPada }'));
  periksa('pembatalan: revisi kalender naik', pb.includes('const revisi = sesi.interviewRevision + 1;'));
  periksa('pembatalan: dicatat per penerima (Surat belum terkirim)', pb.includes('jenis: JenisSurat.PEMBATALAN_INTERVIEW,') && pb.includes('sasaranId: `${sessionId}:${h.ke}`'));
  const rl = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  periksa('pembatalan: Tidak lolos & Mengundurkan diri dari tab Interview saja', (rl.match(/tahapKeluar === 'INTERVIEW' && lamaran\.testSessionId \? await batalkanKalenderPenilai/g) ?? []).length === 2);
  periksa('pembatalan: Cadangkan dari tab Interview saja', rl.includes("tahapCadangan === 'INTERVIEW' && lamaran.testSessionId ? await batalkanKalenderPenilai"));
  const pg = readFileSync('src/lib/pengiriman.ts', 'utf8');
  const ku = readFileSync('src/app/hrd/_ui/JendelaKirimUlang.tsx', 'utf8');
  const rs2 = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  periksa('Kirim ulang undangan hanya ke kandidat (E2E 5 Nov 2026)', ku.includes('hanyaKandidat: true') && rs2.includes('...(body.hanyaKandidat ? { kirimInternal: false } : {})'));
  periksa('pembatalan: bisa dikirim ulang dari Surat belum terkirim', pg.includes('await kirimUlangPembatalan(sesi.id, baris.tujuan)') && !pg.includes('Kirim ulang pembatalan interview belum tersedia'));
}

// --- Jam interview lampau (review HRD 1 Desember 2026, #2) ---
{
  console.log('\nJam interview lampau: hanya "Sudah dikabari di luar aplikasi"');
  const { readFileSync } = require('node:fs') as typeof import('node:fs');
  const kini = new Date('2026-12-01T09:00:00Z'); // 16.00 WIB
  const pagiIni = new Date('2026-12-01T02:00:00Z'); // 09.00 WIB
  const besok = new Date('2026-12-02T02:00:00Z');
  const masuk = new Date('2026-11-28T07:00:00Z');
  for (const kabar of ['EMAIL', 'WHATSAPP', 'SIMPAN', 'TIDAK', undefined]) {
    const c = periksaJamInterview({ mulai: pagiIni, sekarang: kini, kabar, diterima: masuk });
    periksa(`lampau + kabar ${kabar ?? "(kosong)"} → ditolak "Jam itu sudah lewat."`, !c.ok && c.sebab === PESAN_JAM_LEWAT);
  }
  periksa('lampau + LUAR → boleh', periksaJamInterview({ mulai: pagiIni, sekarang: kini, kabar: 'LUAR', diterima: masuk }).ok);
  const sblm = periksaJamInterview({ mulai: new Date('2026-11-27T03:00:00Z'), sekarang: kini, kabar: 'LUAR', diterima: masuk });
  periksa('lampau + LUAR, sebelum tanggal lamaran masuk → ditolak', !sblm.ok && sblm.sebab.includes('sebelum lamaran masuk'));
  periksa('hari yang sama dengan lamaran masuk (lebih pagi) → boleh (dibanding per tanggal)',
    periksaJamInterview({ mulai: new Date('2026-11-28T01:00:00Z'), sekarang: kini, kabar: 'LUAR', diterima: masuk }).ok);
  for (const kabar of ['EMAIL', 'WHATSAPP', 'LUAR', 'SIMPAN']) {
    periksa(`jam yang akan datang + ${kabar} → boleh (aturan lama)`, periksaJamInterview({ mulai: besok, sekarang: kini, kabar, diterima: masuk }).ok);
  }
  periksa('kalimat di jendela sesuai permintaan', KALIMAT_JAM_LAMPAU === "Interview sudah terjadi? Pilih 'Sudah dikabari di luar aplikasi' untuk mencatat jam yang sudah lewat.");
  const rs = readFileSync('src/app/api/hrd/sessions/[sessionId]/route.ts', 'utf8');
  const rl = readFileSync('src/app/api/hrd/lamaran/[id]/route.ts', 'utf8');
  periksa('server menjaga di kedua jalur (sesi & lamaran)', rs.includes('periksaJamInterview(') && rl.includes('periksaJamInterview('));
  periksa('server menolak email ke kandidat untuk jam lampau', rs.includes('PESAN_LAMPAU_TANPA_EMAIL') && rl.includes('PESAN_LAMPAU_TANPA_EMAIL'));
  const ss = readFileSync('src/lib/sessions.ts', 'utf8');
  const la = readFileSync('src/lib/lamaran-aksi.ts', 'utf8');
  periksa(
    'penjaga "harus setelah saat ini" di pustaka hanya dilonggarkan bolehLampau, dan route memberinya hanya untuk LUAR',
    ss.includes('if (!args.bolehLampau && jadwal.mulai.getTime() <= Date.now())') &&
      la.includes('if (!args.bolehLampau && args.mulai.getTime() <= Date.now())') &&
      rs.includes("bolehLampau: body.kabar === 'LUAR'") &&
      rl.includes("bolehLampau: body.kabar === 'LUAR'"),
  );
  const j1 = readFileSync('src/app/hrd/_ui/JendelaJadwal.tsx', 'utf8');
  const j2 = readFileSync('src/app/hrd/_ui/JendelaJadwalUlang.tsx', 'utf8');
  periksa('layar memakai aturan & kalimat yang sama (Jadwalkan & Jadwalkan ulang)',
    [j1, j2].every((x) => x.includes('periksaJamInterview(') && x.includes('{KALIMAT_JAM_LAMPAU}')));
}

// ── Jadwal interview (putaran 3, mockup Agenda & KandidatInterview) ──
{
  const ag = require('../src/lib/jadwal-agenda') as typeof import('../src/lib/jadwal-agenda');
  console.log('\nJadwal interview (agenda)');
  const kamis = new Date('2026-12-03T03:00:00.000Z'); // Kamis 3 Des 2026 10.00 WIB
  const b = (id: string, mulaiWib: string, menit: number, penilai: { nama: string; timHrd?: boolean }[], lain: Partial<import('../src/lib/jadwal-agenda').BarisAgenda> = {}) => ({
    lamaranId: id, sessionId: `s-${id}`, nama: id, lowongan: null, positionId: null,
    mulai: new Date(`${mulaiWib}:00+07:00`).toISOString(), menit, jenis: 'OFFLINE' as const, lokasi: 'Kantor',
    penilai: penilai.map((p) => ({ nama: p.nama, timHrd: p.timHrd === true })),
    penilaian: null, formulir: null, saluran: null, ...lain,
  });
  const B = b('B', '2026-12-03T13:00', 60, [{ nama: 'Penilai 1' }, { nama: 'Tim HRD', timHrd: true }]);
  const C = b('C', '2026-12-03T13:30', 45, [{ nama: 'Penilai 1' }, { nama: 'Penilai 3' }, { nama: 'Tim HRD', timHrd: true }]);
  const D = b('D', '2026-12-03T14:00', 60, [{ nama: 'Penilai 1' }]); // bersisian dengan B (14.00 = akhir B), tumpang-tindih dengan C (sampai 14.15)
  const E = b('E', '2026-12-04T14:00', 60, []);
  const F = b('F', '2026-12-25T09:00', 60, [{ nama: 'Penilai 2' }]);
  const G = b('G', '2026-12-03T13:00', 60, [{ nama: 'Penilai 9' }, { nama: 'Tim HRD', timHrd: true }]);
  const semua = [B, C, D, E, F, G];
  const libur = [{ tanggal: '2026-12-25', jenis: 'NASIONAL' as const, nama: 'Hari Raya Natal', kantorMasuk: false }];
  periksa('agenda: bentrok penilai sama & tumpang-tindih — "Bentrok: Penilai 1 juga di 13.30"', ag.peringatanAgenda(B, semua, libur).join('|') === 'Bentrok: Penilai 1 juga di 13.30');
  periksa('agenda: bentrok dua arah ("juga di 13.00") + dengan 14.00', ag.peringatanAgenda(C, semua, libur).join('|') === 'Bentrok: Penilai 1 juga di 13.00|Bentrok: Penilai 1 juga di 14.00');
  periksa('agenda: bersisian (selesai tepat saat mulai) TIDAK bentrok', !ag.peringatanAgenda(D, semua, libur).includes('Bentrok: Penilai 1 juga di 13.00'));
  periksa('agenda: Tim HRD (kotak surat bersama) tidak dihitung bentrok', ag.peringatanAgenda(G, semua, libur).length === 0);
  periksa('agenda: tanpa penilai', ag.peringatanAgenda(E, semua, libur).join('|') === 'Tanpa penilai');
  periksa('agenda: jatuh di hari libur (daftar hari libur)', ag.peringatanAgenda(F, semua, libur).join('|') === 'Jatuh di hari libur');
  periksa('agenda: cuti bersama yang kantornya masuk bukan hari libur',
    ag.peringatanAgenda(F, semua, [{ tanggal: '2026-12-25', jenis: 'CUTI_BERSAMA', nama: null, kantorMasuk: true }]).length === 0);
  periksa('agenda: kepala hari persis mockup',
    ag.kepalaHari('2026-12-03', kamis, libur).teks === 'Kamis, 3 Des 2026 · hari ini' &&
      ag.kepalaHari('2026-12-04', kamis, libur).teks === 'Jumat, 4 Des 2026 · besok' &&
      ag.kepalaHari('2026-12-25', kamis, libur).libur === 'hari libur (Nasional)');
  const c = ag.hitungChip(semua, kamis);
  periksa('agenda: chip Hari ini · Besok · Minggu ini (s.d. Minggu) · Semua mendatang', c['hari-ini'] === 4 && c.besok === 1 && c['minggu-ini'] === 5 && c.semua === 6);
  periksa('agenda: interview kemarin tidak ikut chip mana pun', ag.hitungChip([b('X', '2026-12-02T09:00', 60, [])], kamis).semua === 0);
  periksa('agenda: minggu ini pada hari Minggu = hari itu saja', ag.akhirMingguIni('2026-12-06') === '2026-12-06' && ag.akhirMingguIni('2026-12-03') === '2026-12-06');
  periksa('agenda: awal hari WIB (00.00 WIB = 17.00 UTC kemarin)', ag.awalHariIniWib(kamis).toISOString() === '2026-12-02T17:00:00.000Z');
  const lewat = b('L', '2026-12-03T09:00', 60, [{ nama: 'A' }, { nama: 'B' }], { penilaian: { isi: 2, total: 2 }, formulir: 'BELUM', saluran: 'WHATSAPP' });
  const nanti = { ...lewat, mulai: new Date('2026-12-04T10:00:00+07:00').toISOString() };
  periksa('agenda: "Penilaian 2/2 terisi" hanya sesudah jam interview', ag.teksPenilaian(lewat, kamis)?.teks === 'Penilaian 2/2 terisi' && ag.teksPenilaian(nanti, kamis) === null);
  periksa('agenda: keterangan sebelum interview = saluran · formulir (mockup baris D)', ag.keteranganAgenda(nanti, kamis) === 'Dikabari lewat WhatsApp · Formulir: belum diisi' && ag.keteranganAgenda(lewat, kamis) === null);
  periksa('agenda: tanpa saluran → "Formulir data diri: sudah diisi"', ag.keteranganAgenda({ ...nanti, saluran: null, formulir: 'SUDAH' }, kamis) === 'Formulir data diri: sudah diisi');
  periksa('agenda: saring penilai & lowongan', ag.saringAgenda(semua, { chip: 'semua', penilai: 'Penilai 1' }, kamis).map((x) => x.lamaranId).join('') === 'BCD');
  const src = (p: string) => (require('node:fs') as typeof import('node:fs')).readFileSync(p, 'utf8');
  const hal = src('src/app/hrd/jadwal-interview/AgendaTabel.tsx');
  periksa('agenda: BACA SAJA — tidak ada fetch/POST di halaman Jadwal interview', !/fetch\(|method: 'POST'/.test(hal + src('src/app/hrd/jadwal-interview/page.tsx') + src('src/app/hrd/jadwal-interview/SaringAgenda.tsx')));
  periksa('agenda: bagian Kandidat & halaman memakai pembaca yang sama', src('src/app/hrd/_kandidat/InterviewHariIni.tsx').includes('bacaAgendaInterview') && src('src/app/hrd/jadwal-interview/page.tsx').includes('bacaAgendaInterview'));
  // K7 (4 Desember 2026): "Lihat semua jadwal →" membuka chip Hari ini.
  periksa('agenda: "Lihat semua jadwal →" membuka chip Hari ini', src('src/app/hrd/_kandidat/InterviewHariIni.tsx').includes('href="/hrd/jadwal-interview?chip=hari-ini"') && (ag.CHIP_AGENDA as readonly string[]).includes('hari-ini'));
}

if (gagal > 0) {
  console.log(`\n${gagal} pemeriksaan GAGAL.\n`);
  process.exit(1);
}
console.log('\nSemua pemeriksaan lulus.\n');
