import { KODE_CONTOH } from './simulasi-soal';

/**
 * Aturan menyalakan / mematikan satu definisi test — MURNI, diuji
 * `npm run cek:simulasi`. Dipakai saklar di Psikotes → Tes (route
 * `/api/hrd/psikotes/tes`, admin) DAN `npm run tes:aktif`, supaya keduanya
 * tidak pernah berbeda pendapat.
 *
 * Dipindah dari `scripts/aktifkan-test.ts` (Tahap H4, 25 Oktober 2026). Alasan
 * lama "lewat terminal, bukan tombol" sudah tidak berlaku: saklarnya diminta
 * ada di layar, untuk admin saja, dan setiap perubahan dicatat.
 *
 * Yang dilakukan `isActive` bukan sekadar menyembunyikan tombol: daftar
 * pembuatan link menyaringnya DAN `createTestSession()` menolak kode test yang
 * tidak aktif. Mematikan tidak menyentuh link yang sudah terbit — attempt
 * menyimpan `testDefinitionId` saat link dibuat.
 */

/**
 * Bank soal CONTOH (`CFIT_CONTOH`) tidak pernah boleh dinyalakan — `isActive`
 * dipaksa `false` selamanya, karena yang menyala muncul di pemilih tes lowongan
 * lalu kandidat bisa dikirimi tes yang setiap jawabannya dihitung salah. Yang
 * mengizinkannya di simulasi adalah tanda `simulasi` pada sesinya.
 *
 * Mematikannya juga ditolak: tidak ada yang perlu dimatikan, dan saklar yang
 * bisa ditekan ke arah mana pun mengundang orang mencoba arah sebaliknya.
 */
export function tolakUbahAktif(kode: string): string | null {
  return KODE_CONTOH.includes(kode)
    ? 'Bank soal contoh hanya dipakai Simulasi dan selalu mati — tidak bisa dinyalakan.'
    : null;
}

/**
 * Masalah yang menahan sebuah test DINYALAKAN. Kosong = boleh.
 *
 * - Bank soal kosong / engine belum ada: kandidat yang dikirimi test itu
 *   tersangkut di sesi yang tidak bisa diselesaikan.
 * - Test lain dengan NAMA layar yang sama sedang aktif: Kraepelin punya dua
 *   bentuk (kolom & kotak) dengan kode berbeda tapi nama sama. Kalau keduanya
 *   menyala, daftar pembuatan link menampilkan dua baris yang kelihatan persis
 *   sama. Tidak ditukar otomatis — mematikan satu bentuk adalah keputusan
 *   tersendiri.
 */
export function periksaNyalakan(t: {
  nama: string;
  jumlahSoal: number;
  adaEngine: boolean;
  /** Kode test LAIN yang aktif dengan nama yang sama. */
  namaKembarAktif: string[];
  scoringMethod: string;
  formulaVersion: string;
}): string[] {
  const masalah: string[] = [];
  if (t.jumlahSoal === 0) masalah.push('bank soalnya masih kosong');
  if (t.namaKembarAktif.length > 0) {
    masalah.push(
      `sudah ada test aktif dengan nama "${t.nama}" (kode ${t.namaKembarAktif.join(', ')}) — matikan dulu yang itu`,
    );
  }
  if (!t.adaEngine) masalah.push(`belum ada engine scoring untuk ${t.scoringMethod} ${t.formulaVersion}`);
  return masalah;
}
