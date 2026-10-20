/**
 * Memeriksa aturan video instruksi — TANPA database, tanpa .env, tanpa jaringan.
 *
 *   npm run cek:video
 *
 * Yang dikunci di sini, dan urutannya urutan bahayanya:
 *
 *   1. **Letak berkas tidak pernah disusun dari teks URL.** Kunci dicocokkan ke
 *      daftar tertutup; kunci karangan ditolak.
 *   2. **Video hanya untuk test pemiliknya** — CFIT untuk CFIT, Kraepelin untuk
 *      Kraepelin bentuk KOTAK (bukan bentuk kolom, walau TestType-nya sama).
 *   3. **Nama berkasnya tetap** — HRD mengunggah memakai nama itu, jadi yang
 *      berubah diam-diam membuat video yang sudah diunggah berhenti tampil.
 */

import {
  BUCKET_VIDEO,
  FOLDER_VIDEO,
  KUNCI_VIDEO,
  alamatVideo,
  gabungTautanTertanda,
  kunciVideoBagianCfit,
  kunciVideoPembuka,
  kunciVideoSah,
  letakVideo,
  videoBolehUntuk,
} from '../src/lib/video-instruksi';
import {
  alamatSematYoutube,
  bacaIdYoutube,
  idYoutubeDari,
  periksaTautanVideo,
  pilihSumberVideo,
} from '../src/lib/video-youtube';
import { butirVideo, videoKosong } from '../src/lib/kelengkapan-psikotes';

let lolos = 0;
let gagal = 0;

function sama(judul: string, dapat: unknown, harusnya: unknown) {
  const a = JSON.stringify(dapat);
  const b = JSON.stringify(harusnya);
  if (a === b) {
    lolos++;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal++;
    console.log(`  ✗ ${judul}\n      dapat    : ${a}\n      harusnya : ${b}`);
  }
}

const CFIT = { type: 'CFIT', scoringMethod: 'CFIT_IQ' };
const KOTAK = { type: 'KRAEPELIN', scoringMethod: 'KRAEPELIN_GRID_ACCURACY' };
const KOLOM = { type: 'KRAEPELIN', scoringMethod: 'KRAEPELIN_SPEED_ACCURACY' };
const DISC = { type: 'DISC', scoringMethod: 'DISC_STANDARD' };

console.log('Nama berkas TETAP — yang diunggah HRD:');
sama('bucket', BUCKET_VIDEO, 'video-instruksi');
sama('enam video', KUNCI_VIDEO.length, 6);
sama(
  'letak tiap video',
  KUNCI_VIDEO.map((k) => letakVideo(k)),
  [
    'cfit/pembuka.mp4',
    'cfit/bagian-1.mp4',
    'cfit/bagian-2.mp4',
    'cfit/bagian-3.mp4',
    'cfit/bagian-4.mp4',
    'kraepelin/petunjuk.mp4',
  ],
);
sama('folder yang dibaca', FOLDER_VIDEO, ['cfit', 'kraepelin']);

console.log('\nKunci dari URL dicocokkan ke daftar tertutup:');
sama('kunci sah', kunciVideoSah('cfit-bagian-2'), true);
sama('bagian 5 tidak ada', kunciVideoSah('cfit-bagian-5'), false);
sama('jalur folder ditolak', kunciVideoSah('../cfit/pembuka.mp4'), false);
sama('letak berkas langsung ditolak', kunciVideoSah('cfit/pembuka.mp4'), false);
sama('nama bawaan objek ditolak', kunciVideoSah('toString'), false);
sama('bukan teks ditolak', kunciVideoSah(42), false);

console.log('\nVideo hanya untuk test pemiliknya:');
sama('CFIT boleh video bagian', videoBolehUntuk('cfit-bagian-1', CFIT), true);
sama('CFIT boleh pembuka', videoBolehUntuk('cfit-pembuka', CFIT), true);
sama('CFIT TIDAK boleh video Kraepelin', videoBolehUntuk('kraepelin', CFIT), false);
sama('Kraepelin kotak boleh videonya', videoBolehUntuk('kraepelin', KOTAK), true);
sama('Kraepelin kotak TIDAK boleh video CFIT', videoBolehUntuk('cfit-pembuka', KOTAK), false);
sama('Kraepelin KOLOM tidak punya video', videoBolehUntuk('kraepelin', KOLOM), false);
sama('DISC tidak punya video', videoBolehUntuk('cfit-bagian-1', DISC), false);

console.log('\nVideo di layar yang benar:');
sama('pembuka CFIT', kunciVideoPembuka(CFIT), 'cfit-pembuka');
sama('pembuka Kraepelin kotak', kunciVideoPembuka(KOTAK), 'kraepelin');
sama('Kraepelin kolom tanpa pembuka', kunciVideoPembuka(KOLOM), null);
sama('DISC tanpa pembuka', kunciVideoPembuka(DISC), null);
sama('bagian 1..4', [1, 2, 3, 4].map(kunciVideoBagianCfit), [
  'cfit-bagian-1',
  'cfit-bagian-2',
  'cfit-bagian-3',
  'cfit-bagian-4',
]);
sama('bagian 0 & 5 tanpa video', [0, 5].map(kunciVideoBagianCfit), [null, null]);

console.log('\nAlamat & tautan tertanda:');
sama(
  'alamat di halaman = route aplikasi, bukan tautan Supabase',
  alamatVideo('tok', 'att', 'kraepelin'),
  '/api/candidate/tok/attempt/att/video/kraepelin',
);
sama(
  'jalur relatif dari Supabase dilengkapi',
  gabungTautanTertanda('https://abc.supabase.co/', '/object/sign/video-instruksi/cfit/pembuka.mp4?token=x'),
  'https://abc.supabase.co/storage/v1/object/sign/video-instruksi/cfit/pembuka.mp4?token=x',
);
sama(
  'tautan lengkap dipakai apa adanya',
  gabungTautanTertanda('https://abc.supabase.co', 'https://abc.supabase.co/storage/v1/x?token=y'),
  'https://abc.supabase.co/storage/v1/x?token=y',
);
sama('jawaban kosong → null', gabungTautanTertanda('https://abc.supabase.co', ''), null);
sama('jawaban asing → null, bukan ditebak', gabungTautanTertanda('https://abc.supabase.co', 'x?y'), null);
sama('http (tanpa s) ditolak', gabungTautanTertanda('https://abc.supabase.co', 'http://evil/x'), null);

console.log('\nYouTube (21 September 2026):');
const ID = 'dQw4w9WgXcQ';
for (const t of [
  ID,
  `https://youtu.be/${ID}`,
  `https://youtu.be/${ID}?si=abc`,
  `https://www.youtube.com/watch?v=${ID}&t=10s`,
  `youtube.com/watch?v=${ID}`,
  `https://m.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/embed/${ID}`,
  `https://www.youtube.com/shorts/${ID}`,
  `https://youtube.com/live/${ID}`,
  `  https://youtu.be/${ID}  `,
]) {
  sama(`terbaca: ${t.trim()}`, bacaIdYoutube(t), ID);
}
for (const t of [
  'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view',
  'https://evil.com/watch?v=' + ID,
  'https://youtube.com.evil.com/watch?v=' + ID,
  'https://youtu.be/pendek',
  'https://www.youtube.com/@infarm',
  'bukan tautan',
  '',
]) {
  sama(`ditolak, bukan ditebak: ${t || '(kosong)'}`, bacaIdYoutube(t), null);
}
sama(
  'sematan lewat youtube-nocookie, saran video dibatasi (rel=0)',
  alamatSematYoutube(ID),
  `https://www.youtube-nocookie.com/embed/${ID}?rel=0&modestbranding=1&playsinline=1`,
);
sama(
  'YouTube menang atas berkas Supabase',
  pilihSumberVideo(ID, '/api/x')?.jenis,
  'YOUTUBE',
);
sama('tanpa YouTube → berkas Supabase', pilihSumberVideo(null, '/api/x'), { jenis: 'BERKAS', src: '/api/x' });
sama('tanpa keduanya → tanpa video', pilihSumberVideo(null, null), null);

// Tahap H4 (25 Oktober 2026): tautannya di database, disimpan lewat layar admin.
// Berkas JSON-nya dibuang, jadi yang dikunci sekarang PEMERIKSA saat disimpan —
// tempelan yang salah ditolak saat itu juga, bukan ditemukan kandidat.
console.log('\nPemeriksa tautan saat disimpan (Tahap H4):');
sama('kosong = sah, kembali ke berkas Supabase', periksaTautanVideo('   '), { kosong: true });
sama('youtu.be diterima, tautan dirapikan', periksaTautanVideo(`  https://youtu.be/${ID} `), {
  kosong: false,
  id: ID,
  tautan: `https://youtu.be/${ID}`,
});
{
  const drive = periksaTautanVideo('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view');
  sama('tautan Google Drive ditolak, alasannya disebut', 'tolak' in drive && /Drive/.test(drive.tolak), true);
  const lain = periksaTautanVideo('https://vimeo.com/123');
  sama('tautan bukan YouTube ditolak', 'tolak' in lain, true);
}
sama('tautan tersimpan dibaca jadi ID', idYoutubeDari(`https://youtu.be/${ID}`), ID);
sama('tautan tersimpan kosong → tanpa YouTube', idYoutubeDari(null), null);
sama('tautan tersimpan tak terbaca → tanpa YouTube, bukan kotak hitam', idYoutubeDari('rusak'), null);

console.log('\nKelengkapan: video tanpa YouTube (Tahap H4):');
{
  const semuaKosong = Object.fromEntries(KUNCI_VIDEO.map((k) => [k, null])) as Record<
    (typeof KUNCI_VIDEO)[number],
    string | null
  >;
  sama('CFIT + Kraepelin kotak aktif → enam kosong', videoKosong(semuaKosong, [CFIT, KOTAK]).length, 6);
  sama('hanya CFIT aktif → lima', videoKosong(semuaKosong, [CFIT]).length, 5);
  sama('Kraepelin KOLOM tidak punya video', videoKosong(semuaKosong, [KOLOM, DISC]), []);
  sama(
    'yang terisi tidak dihitung kosong',
    videoKosong({ ...semuaKosong, kraepelin: `https://youtu.be/${ID}` }, [KOTAK]),
    [],
  );
  sama('tanpa yang kosong → tanpa butir', butirVideo([]), null);
  sama('butir mengarah ke tab Video', butirVideo(['kraepelin'])?.ke, 'video');
}

console.log(`\n${lolos} lolos, ${gagal} gagal.\n`);
if (gagal > 0) process.exit(1);
