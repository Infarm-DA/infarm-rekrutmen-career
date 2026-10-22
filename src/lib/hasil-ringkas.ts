/**
 * Intisari hasil satu test, untuk jendela "Tinjau hasil psikotes".
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:hasil`.
 *
 * **Tidak ada satu pun perhitungan di sini.** Semua angka dibaca apa adanya
 * dari `test_results.summary` yang sudah dihasilkan engine scoring. Kalau
 * fieldnya tidak ada, barisnya tidak muncul — bukan diisi tebakan. Ini aturan
 * yang sama dengan seluruh jalur psikometri di aplikasi ini: menghitung ulang
 * di layar berarti dua rumus untuk satu angka, dan yang menyimpang tidak
 * memunculkan error, hanya skor yang salah.
 *
 * Sengaja RINGKAS. Halaman hasil gabungan (`/hrd/sessions/[id]/hasil`) tetap
 * jadi rujukan lengkap, dan tiap baris di jendela ini menautkannya. Yang
 * dibutuhkan HRD di titik keputusan bukan seluruh tabel — melainkan cukup
 * angka untuk tahu apakah perlu membuka tabelnya.
 */

import { bacaKategoriCfit } from './cfit-kategori';
import type { IsiTafsirCfit } from './tafsir';

/** Jenis test, dibaca dari `TestDefinition.type`. */
export type JenisTest =
  | 'DISC'
  | 'BELBIN'
  | 'PAPI_KOSTICK'
  | 'KRAEPELIN'
  | 'CFIT'
  | (string & {});

/** Satu angka siap tampil. `nilai` sudah berupa teks — layar tidak menghitung. */
export type ButirRingkas = { label: string; nilai: string };

function teks(x: unknown): string | null {
  return typeof x === 'string' && x.trim() !== '' ? x : null;
}

function angka(x: unknown): number | null {
  return typeof x === 'number' && Number.isFinite(x) ? x : null;
}

/** Nama-nama pada daftar objek, mis. `topRoles` Belbin atau `tertinggi` PAPI. */
function namaDari(x: unknown, batas: number): string | null {
  if (!Array.isArray(x)) return null;
  const nama = x
    .map((b) => (typeof b === 'object' && b !== null ? teks((b as { name?: unknown }).name) : null))
    .filter((n): n is string => n !== null)
    .slice(0, batas);
  return nama.length > 0 ? nama.join(', ') : null;
}

/**
 * Intisari satu test.
 *
 * Bercabang pada **jenis test**, kecuali Kraepelin yang bercabang pada bentuk
 * yang dicatat engine-nya sendiri di `summary.bentuk`. Itu mengikuti aturan
 * yang sudah berlaku: kedua bentuk Kraepelin memakai `TestType` yang sama, dan
 * yang membedakannya metode scoringnya — bercabang pada `TestType` di sini
 * akan menampilkan skala 1–7 untuk bentuk yang tidak punya skala apa pun.
 */
export function ringkasHasil(
  jenis: JenisTest,
  summary: unknown,
  /** Versi tafsir CFIT hasil ini (kategori & ambang); kosong = bawaan berkas. */
  tafsirCfit?: IsiTafsirCfit,
): ButirRingkas[] {
  if (typeof summary !== 'object' || summary === null) return [];
  const s = summary as Record<string, unknown>;
  const butir: ButirRingkas[] = [];
  const tulis = (label: string, nilai: string | null) => {
    if (nilai !== null) butir.push({ label, nilai });
  };

  switch (jenis) {
    case 'CFIT': {
      // Tiga keadaan, dan ketiganya berbeda arti — jangan disatukan:
      // angka dari tabel, batas ("di bawah IQ 55"), atau tabel tanpa barisnya.
      // Yang ketiga tampil sebagai "—", bukan sebagai angka yang dikira-kira.
      // Sejak 14 September 2026 ditulis bersama ambang & kategori HRD —
      // "80/90 (Low Average / Di bawah Rata-Rata)". Lihat cfit-kategori.ts.
      const iq = angka(s.iq);
      const bacaan = bacaKategoriCfit({ iq, iqTeks: teks(s.iqTeks) }, tafsirCfit);
      tulis(
        'IQ',
        bacaan
          ? bacaan.kategori
            ? `${bacaan.skor} (${bacaan.kategori.label})`
            : bacaan.skor
          : '—',
      );
      const benar = angka(s.benar);
      const total = angka(s.jumlahSoal);
      if (benar !== null && total !== null) tulis('Benar', `${benar} dari ${total}`);
      break;
    }

    case 'KRAEPELIN': {
      if (s.bentuk === 'KOTAK') {
        // Dua skala 1–7, keduanya "7 = terbaik". Penyebutnya ditulis supaya
        // angka 3 tidak terbaca sebagai 3 dari 100.
        const cepat = angka(s.skorKecepatan);
        const teliti = angka(s.skorKetelitian);
        tulis('Kecepatan', cepat !== null ? `${cepat} dari 7` : null);
        tulis('Ketelitian', teliti !== null ? `${teliti} dari 7` : null);
        const benar = angka(s.benar);
        const salah = angka(s.salah);
        if (benar !== null && salah !== null) tulis('Jawaban', `${benar} benar · ${salah} salah`);
      } else {
        // Bentuk kolom tidak punya norma yang boleh dipakai, jadi tidak ada
        // skala apa pun di sini — hanya angka mentah, dengan nama apa adanya.
        const benar = angka(s.totalBenar);
        const salah = angka(s.totalSalah);
        if (benar !== null && salah !== null) tulis('Jawaban', `${benar} benar · ${salah} salah`);
        const rata = angka(s.rataRataPerKolom);
        tulis('Rata-rata per kolom', rata !== null ? String(rata) : null);
      }
      break;
    }

    case 'DISC': {
      tulis('Profil', teks(s.code));
      tulis('Kepribadian', teks(s.deskripsiKepribadian));
      break;
    }

    case 'BELBIN': {
      tulis('Peran teratas', namaDari(s.topRoles, 3));
      break;
    }

    case 'PAPI_KOSTICK': {
      tulis('Tertinggi', namaDari(s.tertinggi, 3));
      tulis('Terendah', namaDari(s.terendah, 3));
      break;
    }
  }

  return butir;
}

/**
 * Apakah angka test ini boleh dibandingkan antar kandidat.
 *
 * **Hanya CFIT.** DISC, Belbin, dan PAPI ipsatif — bermakna sebagai
 * perbandingan antar dimensi pada diri satu orang, bukan antar orang. Kalimat
 * ini muncul di jendela keputusan justru karena di situlah godaan
 * membandingkannya paling besar: dua kandidat dibuka berturut-turut, dan
 * angkanya berjajar seolah bisa disandingkan.
 */
export function bolehDibandingkan(jenis: JenisTest): boolean {
  return jenis === 'CFIT';
}
