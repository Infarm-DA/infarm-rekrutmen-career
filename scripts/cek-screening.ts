/**
 * Memeriksa aturan penyusunan form screening — TANPA database, tanpa .env.
 *
 *   npm run cek:screening
 *
 * Kenapa ini perlu padahal tidak ada test runner: form yang cacat tersimpan
 * tanpa keluhan apa pun. Yang menemukan cacatnya adalah kandidat, saat membuka
 * tautan dan menemukan pertanyaan pilihan tanpa satu pun pilihan — dan pada saat
 * itu orang yang sedang dinilai sudah kehilangan kepercayaan pada prosesnya.
 */

import {
  ISIAN_BAKU,
  LABEL_BENTUK,
  SEMUA_BENTUK,
  butuhPilihan,
  periksaFormTerbit,
  rapikanDraf,
  type FormDraf,
  type PertanyaanDraf,
} from '../src/lib/screening';

let lolos = 0;
let gagal = 0;

function sama(judul: string, dapat: unknown, harusnya: unknown) {
  const cocok = JSON.stringify(dapat) === JSON.stringify(harusnya);
  if (cocok) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(
      `  ✗ ${judul}\n      harusnya ${JSON.stringify(harusnya)}, dapat ${JSON.stringify(dapat)}`,
    );
  }
}

function tanya(over: Partial<PertanyaanDraf> = {}): PertanyaanDraf {
  return {
    label: 'Berapa gaji yang Anda harapkan?',
    bentuk: 'ANGKA',
    hint: null,
    pilihan: [],
    wajib: true,
    ...over,
  };
}

function form(over: Partial<FormDraf> = {}): FormDraf {
  return {
    judul: 'Screening awal',
    naskah: 'Dengan mengisi form ini Anda menyatakan bersedia mengikuti proses seleksi.',
    labelSetuju: 'Saya setuju dan bersedia lanjut',
    labelTolak: 'Saya tidak bersedia',
    pesanSelesai: null,
    pertanyaan: [tanya()],
    ...over,
  };
}

/** Jumlah masalah, dan nomor pertanyaan tempat masalahnya ditemukan. */
function ringkas(f: FormDraf) {
  return periksaFormTerbit(f).map((m) => m.pertanyaan);
}

console.log('=== Form screening ===\n');

// ------------------------------------------------------------
console.log('Isian baku tidak boleh hilang:');

sama('ada empat isian baku', ISIAN_BAKU.length, 4);
sama(
  'keempatnya sesuai yang ditetapkan HRD',
  ISIAN_BAKU.map((i) => i.kunci),
  ['nama', 'jabatan', 'posisi', 'email'],
);

// ------------------------------------------------------------
console.log('\nForm yang benar lolos tanpa keluhan:');

sama('form lengkap', ringkas(form()), []);
sama('tanpa pertanyaan tambahan pun boleh', ringkas(form({ pertanyaan: [] })), []);
sama(
  'pesan selesai boleh kosong',
  ringkas(form({ pesanSelesai: '   ' })),
  [],
);

// ------------------------------------------------------------
console.log('\nYang menyangkut form itu sendiri:');

sama('judul kosong ditolak', ringkas(form({ judul: '  ' })), [null]);
sama('naskah kosong ditolak', ringkas(form({ naskah: '\n\n  ' })), [null]);
sama('tombol setuju tanpa tulisan ditolak', ringkas(form({ labelSetuju: '' })), [null]);
sama('tombol menolak tanpa tulisan ditolak', ringkas(form({ labelTolak: '' })), [null]);

// Semua masalah dikumpulkan sekaligus, bukan berhenti di yang pertama.
sama(
  'empat kesalahan sekaligus dilaporkan sekaligus',
  ringkas(form({ judul: '', naskah: '', labelSetuju: '', labelTolak: '' })).length,
  4,
);

sama(
  'naskah kelewat panjang ditolak',
  ringkas(form({ naskah: 'a'.repeat(20001) })),
  [null],
);

sama(
  'pertanyaan kelewat banyak ditolak',
  ringkas(
    form({
      pertanyaan: Array.from({ length: 41 }, (_, i) => tanya({ label: `Pertanyaan ${i + 1}` })),
    }),
  ),
  [null],
);

// ------------------------------------------------------------
console.log('\nYang menyangkut pertanyaannya:');

sama('pertanyaan tanpa tulisan ditolak', ringkas(form({ pertanyaan: [tanya({ label: ' ' })] })), [1]);

sama(
  'pertanyaan pilihan tanpa pilihan ditolak',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: [] })] })),
  [1],
);
sama(
  'pertanyaan pilihan dengan satu pilihan ditolak',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['Ya'] })] })),
  [1],
);
sama(
  'dua pilihan sudah cukup',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_BANYAK', pilihan: ['Pagi', 'Malam'] })] })),
  [],
);
sama(
  'pilihan yang tertulis dua kali ditolak',
  ringkas(
    form({ pertanyaan: [tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['Ya', 'ya', 'Tidak'] })] }),
  ),
  [1],
);
sama(
  'pilihan yang tertinggal pada bentuk yang tidak memakainya disebut',
  ringkas(form({ pertanyaan: [tanya({ bentuk: 'YA_TIDAK', pilihan: ['Ya', 'Tidak'] })] })),
  [1],
);

sama(
  'dua pertanyaan berbunyi sama ditolak, dan yang ditunjuk yang KEDUA',
  ringkas(
    form({
      pertanyaan: [tanya({ label: 'Kapan bisa mulai?' }), tanya({ label: 'kapan  bisa MULAI?' })],
    }),
  ),
  [2],
);

sama(
  'nomor pertanyaan yang dilaporkan mulai dari 1, bukan 0',
  ringkas(
    form({
      pertanyaan: [tanya(), tanya({ label: 'Kapan bisa mulai?' }), tanya({ label: '' })],
    }),
  ),
  [3],
);

// ------------------------------------------------------------
console.log('\nBentuk jawaban:');

sama('ada tujuh bentuk', SEMUA_BENTUK.length, 7);
sama(
  'semua bentuk punya nama untuk dibaca orang',
  SEMUA_BENTUK.every((b) => (LABEL_BENTUK[b] ?? '') !== ''),
  true,
);
sama(
  'hanya dua bentuk yang butuh daftar pilihan',
  SEMUA_BENTUK.filter(butuhPilihan),
  ['PILIHAN_SATU', 'PILIHAN_BANYAK'],
);

// ------------------------------------------------------------
console.log('\nMerapikan draf:');

const rapi = rapikanDraf(
  form({
    judul: '  Screening awal  ',
    naskah: 'Baris satu\r\nBaris dua\n\n\n',
    pesanSelesai: '  Terima kasih.  ',
    pertanyaan: [
      tanya({ label: '  Berapa gaji?  ', hint: '  dalam rupiah  ' }),
      tanya({ bentuk: 'PILIHAN_SATU', pilihan: ['  Pagi  ', '', '   ', 'Malam'] }),
      // Bentuk yang tidak memakai pilihan: daftarnya dibuang, bukan disimpan.
      tanya({ bentuk: 'TEKS_SINGKAT', pilihan: ['sisa lama'] }),
    ],
  }),
);

sama('spasi di ujung judul dibuang', rapi.judul, 'Screening awal');
sama('akhir baris Windows disamakan', rapi.naskah, 'Baris satu\nBaris dua');
sama('pesan selesai dirapikan', rapi.pesanSelesai, 'Terima kasih.');
sama('spasi di ujung pertanyaan dibuang', rapi.pertanyaan[0].label, 'Berapa gaji?');
sama('keterangan kosong jadi null', rapikanDraf(form()).pertanyaan[0].hint, null);
sama('pilihan kosong dibuang', rapi.pertanyaan[1].pilihan, ['Pagi', 'Malam']);
sama('pilihan pada bentuk yang tidak memakainya dibuang', rapi.pertanyaan[2].pilihan, []);

// Pertanyaan yang labelnya masih kosong TIDAK dibuang — HRD mungkin sedang
// menyusunnya, dan menghapus baris yang sedang diketik orang adalah cara
// tercepat membuat orang berhenti memakai satu halaman.
sama(
  'pertanyaan yang belum ditulis tetap disimpan sebagai draf',
  rapikanDraf(form({ pertanyaan: [tanya({ label: '' })] })).pertanyaan.length,
  1,
);

// Merapikan tidak boleh mengubah kesimpulan pemeriksaan.
sama(
  'draf yang sudah dirapikan tetap dinilai sama',
  ringkas(rapikanDraf(form())),
  ringkas(form()),
);

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
