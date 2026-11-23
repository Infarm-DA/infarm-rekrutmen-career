import { DiscProfileCards, type LineProfile } from '../results/[resultId]/DiscProfile';
import { BelbinProfile, type BelbinRole, type BelbinTopRole } from '../results/[resultId]/BelbinProfile';
import { PapiProfile, type PapiFactor, type PapiGroup } from '../results/[resultId]/PapiProfile';
import { KraepelinProfile, type TitikKurva } from '../results/[resultId]/KraepelinProfile';
import { KraepelinGridProfile, type TitikSegmen } from '../results/[resultId]/KraepelinGridProfile';
import { CfitProfile, type BagianCfit } from '../results/[resultId]/CfitProfile';
import type { IsiTafsir } from '@/lib/tafsir';

/**
 * Memilih dan mengisi kartu profil yang benar untuk satu hasil test.
 *
 * SATU pemetaan `summary` → props, dipakai **halaman hasil per test** dan
 * **jendela tinjauan** di Progress rekrutmen. Sebelumnya pemetaan ini hanya ada
 * di `results/[resultId]/page.tsx`; menyalinnya ke jendela berarti dua tempat
 * yang membaca satu bentuk data, dan keduanya pasti menyimpang suatu hari —
 * lalu HRD melihat angka yang berbeda di dua layar untuk kandidat yang sama,
 * tanpa cara mengetahui mana yang benar.
 *
 * **Tidak ada perhitungan di sini.** Semua angka dibaca apa adanya dari
 * `test_results.summary` yang sudah dihasilkan engine scoring. Nilai bawaan
 * `?? 0` yang ada di bawah bukan menebak — ia hanya menjaga komponen tetap
 * tergambar saat satu field hilang; yang menandai hasil yang belum lengkap
 * adalah `warnings` dari engine, dan itu ditampilkan pemanggilnya.
 *
 * Sengaja **tanpa `'use client'`**: server component boleh memakainya, dan
 * komponen klien yang mengimpornya menariknya ikut ke bundel browser. Dua di
 * antara kartunya (kedua Kraepelin) memang klien; empat sisanya tidak mengimpor
 * apa pun sama sekali, jadi aman di kedua sisi.
 */

/** Bentuk minimum yang dibutuhkan untuk memilih kartunya. */
export type TestUntukProfil = {
  jenis: string;
  /** Yang membedakan dua bentuk Kraepelin. Lihat catatan di bawah. */
  metodeScoring: string;
  summary: unknown;
  /**
   * Versi tafsir yang dipakai hasil ini (1 November 2026). Hanya Kraepelin
   * kotak & CFIT yang membacanya — kalimat mereka dipilih saat tampil; PAPI,
   * DISC, Belbin sudah tersalin ke `summary` saat dihitung. Kosong = bawaan
   * berkas repo (database belum punya versi).
   */
  tafsir?: IsiTafsir | null;
};

/** Kalimat untuk Line DISC tanpa profil di halaman user (keputusan HRD 22 Oktober 2026). */
export const DISC_TANPA_PROFIL_USER = 'Pola jawaban ini belum punya profil — perlu penilaian psikolog.';

/** Pengantar deskripsi kepribadian DISC di halaman user (keputusan HRD 22 Oktober 2026). */
/**
 * Kalimat ipsatif (CLAUDE.md) — SATU bunyi, dan WAJIB menyebut pengecualian
 * CFIT. Sejak M3c (23 Oktober 2026) tampil sebagai keterangan kecil di bawah
 * judul kartu PAPI/Belbin dan di atas grafik DISC, hanya di jendela Tinjau
 * hasil; `/u` tidak memasangnya (keterangannya di surat).
 */
export const KALIMAT_IPSATIF =
  'Skor DISC, PAPI, dan Belbin hanya dibaca dalam diri satu orang. Jangan dibandingkan antar kandidat, kecuali IQ CFIT.';

export const PENGANTAR_DESKRIPSI_DISC_USER = 'Gambaran umum gaya kerja, bukan diagnosis. Konfirmasi lewat interview.';

export function ProfilHasil({
  tes,
  untukUser = false,
  onPilihFaktorPapi,
  catatanIpsatif,
  peringatanTampil = false,
  tanpaKakiNorma = false,
}: {
  tes: TestUntukProfil;
  untukUser?: boolean;
  /** Layar HRD saja (M4): klik faktor PAPI → tampilan Jawaban tersaring. */
  onPilihFaktorPapi?: (kode: string) => void;
  /** Kalimat ipsatif di bawah judul kartu PAPI/Belbin/DISC — hanya Tinjau hasil (M3c). */
  catatanIpsatif?: string;
  /**
   * Layar ini SUDAH menampilkan kotak "Perlu diperhatikan" (peringatan engine)
   * di atas kartu — kotak amber PINDAH Kraepelin yang mengulangnya tidak
   * digambar lagi (M3c 6b). `/u` tidak menampilkan peringatan, jadi di sana
   * kotaknya tetap.
   */
  peringatanTampil?: boolean;
  /** Kaki "Tabel konversi: …" CFIT dibuang — versi norma sudah di bilah (Tinjau hasil, M3c 6c). */
  tanpaKakiNorma?: boolean;
}) {
  if (typeof tes.summary !== 'object' || tes.summary === null) return null;
  const summary = tes.summary as Record<string, unknown>;

  // Dua bentuk Kraepelin memakai TestType yang SAMA. Yang membedakan tampilan
  // hasilnya adalah metode scoringnya — angkanya berbeda arti dan tidak boleh
  // saling dibandingkan, jadi kartunya pun tidak boleh tertukar. Jangan
  // bercabang pada `jenis` di sini.
  const kraepelinKotak = tes.metodeScoring === 'KRAEPELIN_GRID_ACCURACY';

  if (tes.jenis === 'BELBIN' && Array.isArray(summary.roles)) {
    return (
      <BelbinProfile
        roles={summary.roles as BelbinRole[]}
        topRoles={(summary.topRoles ?? []) as BelbinTopRole[]}
        totalPoin={Number(summary.totalPoin ?? 0)}
        totalPoinSeharusnya={Number(summary.totalPoinSeharusnya ?? 0)}
        catatanIpsatif={catatanIpsatif}
      />
    );
  }

  if (tes.jenis === 'PAPI_KOSTICK' && Array.isArray(summary.factors)) {
    return (
      <PapiProfile
        factors={summary.factors as PapiFactor[]}
        groups={(summary.groups ?? []) as PapiGroup[]}
        soalDijawab={Number(summary.soalDijawab ?? 0)}
        soalTotal={Number(summary.soalTotal ?? 0)}
        // Semua area & faktor terbuka tanpa buka-tutup, di HRD juga (23 November 2026, keputusan pemilik).
        semuaTerbuka
        onPilihFaktor={untukUser ? undefined : onPilihFaktorPapi}
        catatanIpsatif={catatanIpsatif}
      />
    );
  }

  if (tes.jenis === 'KRAEPELIN' && kraepelinKotak) {
    return (
      <KraepelinGridProfile
        segmen={(Array.isArray(summary.segmen) ? summary.segmen : []) as TitikSegmen[]}
        jumlahSoal={Number(summary.jumlahSoal ?? 0)}
        dikerjakan={Number(summary.dikerjakan ?? 0)}
        benar={Number(summary.benar ?? 0)}
        salah={Number(summary.salah ?? 0)}
        akurasi={Number(summary.akurasi ?? 0)}
        belumDijawab={Number(summary.belumDijawab ?? 0)}
        jumlahPindah={Number(summary.jumlahPindah ?? 0)}
        soalTerakhir={Number(summary.soalTerakhir ?? 0)}
        skorKecepatan={typeof summary.skorKecepatan === 'number' ? summary.skorKecepatan : null}
        skorKetelitian={typeof summary.skorKetelitian === 'number' ? summary.skorKetelitian : null}
        skorNol={Number(summary.skorNol ?? 0)}
        penandaSeharusnya={
          typeof summary.penandaSeharusnya === 'number' ? summary.penandaSeharusnya : null
        }
        selisihPindah={Number(summary.selisihPindah ?? 0)}
        totalSalah={Number(summary.totalSalah ?? 0)}
        benarDinilai={
          summary.benarDinilai === undefined ? undefined : Number(summary.benarDinilai)
        }
        salahDinilai={
          summary.salahDinilai === undefined ? undefined : Number(summary.salahDinilai)
        }
        koreksiPindah={summary.koreksiPindah === true}
        waktuPengerjaanDetik={
          typeof summary.waktuPengerjaanDetik === 'number'
            ? summary.waktuPengerjaanDetik
            : undefined
        }
        kehabisanSoal={summary.kehabisanSoal === true}
        normaNama={typeof summary.normaNama === 'string' ? summary.normaNama : null}
        normaVersi={typeof summary.normaVersi === 'number' ? summary.normaVersi : null}
        tafsir={tes.tafsir?.kode === 'KRAEPELIN' ? tes.tafsir : undefined}
        tanpaKotakPindah={peringatanTampil}
        untukUser={untukUser}
      />
    );
  }

  if (tes.jenis === 'KRAEPELIN' && Array.isArray(summary.kurva)) {
    return (
      <KraepelinProfile
        kurva={summary.kurva as TitikKurva[]}
        rataRata={Number(summary.rataRataPerKolom ?? 0)}
        puncak={Number(summary.puncak ?? 0)}
        terendah={Number(summary.terendah ?? 0)}
        rentang={Number(summary.rentang ?? 0)}
        totalBenar={Number(summary.totalBenar ?? 0)}
        totalSalah={Number(summary.totalSalah ?? 0)}
        totalDikerjakan={Number(summary.totalDikerjakan ?? 0)}
        persenBenar={typeof summary.persenBenar === 'number' ? summary.persenBenar : null}
        kolomTersedia={Number(summary.kolomTersedia ?? 0)}
        kolomDikerjakan={Number(summary.kolomDikerjakan ?? 0)}
        tempoDetik={typeof summary.tempoDetik === 'number' ? summary.tempoDetik : null}
      />
    );
  }

  if (tes.jenis === 'CFIT') {
    return (
      <CfitProfile
        iq={typeof summary.iq === 'number' ? summary.iq : null}
        iqTeks={typeof summary.iqTeks === 'string' ? summary.iqTeks : null}
        iqBerupaBatas={summary.iqBerupaBatas === true}
        benar={Number(summary.benar ?? 0)}
        salah={Number(summary.salah ?? 0)}
        kosong={Number(summary.kosong ?? 0)}
        jumlahSoal={Number(summary.jumlahSoal ?? 0)}
        dapatDinilai={Number(summary.dapatDinilai ?? 0)}
        bagian={(Array.isArray(summary.bagian) ? summary.bagian : []) as BagianCfit[]}
        soalTanpaKunci={Number(summary.soalTanpaKunci ?? 0)}
        soalKunciGanda={Number(summary.soalKunciGanda ?? 0)}
        /* Hasil yang dihitung sebelum 2 September 2026 tidak punya bidang ini. */
        jawabanKurangLengkap={Number(summary.jawabanKurangLengkap ?? 0)}
        normaNama={typeof summary.normaNama === 'string' ? summary.normaNama : null}
        normaVersi={typeof summary.normaVersi === 'number' ? summary.normaVersi : null}
        tafsir={tes.tafsir?.kode === 'CFIT' ? tes.tafsir : undefined}
        catatanBanding={!untukUser}
        tanpaKakiNorma={tanpaKakiNorma}
      />
    );
  }

  if (tes.jenis === 'DISC') {
    const selves = [
      summary.maskPublicSelf,
      summary.corePrivateSelf,
      summary.mirrorPerceivedSelf,
    ].filter(Boolean) as LineProfile[];
    // DISC tidak punya judul kartu: kalimat ipsatif jadi satu baris kecil di
    // atas ketiga grafiknya (M3c, keputusan user 23 Oktober 2026).
    return selves.length > 0 ? (
      <div className="space-y-2">
        {catatanIpsatif && <p className="text-meta text-tinta-redup">{catatanIpsatif}</p>}
        <DiscProfileCards profiles={selves} tanpaProfil={untukUser ? DISC_TANPA_PROFIL_USER : undefined} tetap />
      </div>
    ) : null;
  }

  return null;
}

/**
 * Deskripsi kepribadian, kalau engine-nya menghasilkannya.
 *
 * Dipisah dari `ProfilHasil` karena di halaman hasil ia memang kartu
 * tersendiri di bawah grafiknya — bukan bagian dari grafik itu.
 */
export function bacaDeskripsiKepribadian(summary: unknown): string | null {
  if (typeof summary !== 'object' || summary === null) return null;
  const d = (summary as Record<string, unknown>).deskripsiKepribadian;
  return typeof d === 'string' && d.trim() !== '' ? d : null;
}
