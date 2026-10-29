'use client';

import { useEffect, useState } from 'react';
import { pilihKombinasiKraepelin } from '@/lib/kraepelin-interpretasi-baca';
import { polaKraepelin } from '@/lib/kraepelin-pola';
import type { IsiTafsirKraepelin } from '@/lib/tafsir';
import { ROSE, ZINC } from '@/lib/warna';

/**
 * Hasil Kraepelin bentuk KOTAK.
 *
 * Yang dibaca lebih dulu adalah angka ketelitiannya (berapa persen benar dari
 * yang dikerjakan), bukan jumlah totalnya — kandidat yang mengerjakan 80 soal
 * dengan 40 benar tidak lebih baik daripada yang mengerjakan 45 dengan 40
 * benar. Jumlah total sangat bergantung pada seberapa lama pengawas menjalankan
 * tesnya, dan itu di luar kendali kandidat.
 *
 * Grafik per bagian menyusul di bawahnya. Ia hanya bisa digambar kalau pengawas
 * memberi aba-aba "pindah" — tanpa itu seluruh pengerjaan jadi satu bagian dan
 * naik-turunnya tidak terlihat.
 *
 * Semua angka di sini hitungan mentah. Penamaan panker/tianker/janker/hanker
 * menunggu lembar kerja resmi HRD.
 */

export type TitikSegmen = {
  nomor: number;
  dariSoal: number;
  sampaiSoal: number;
  dikerjakan: number;
  benar: number;
  salah: number;
};

/**
 * Warna data (M3, 23 Oktober 2026 — aturan F): abu tua untuk benar dan untuk
 * petak skala, BUKAN hijau — hijau berarti merek & tombol utama. Salah
 * per bagian memakai rose-300: "jawaban salah per soal" adalah fakta per soal,
 * bukan penilaian kandidat (keputusan HRD 23 Oktober 2026; M4 memakai warna
 * yang sama). Keduanya selalu disertai legenda bertulisan.
 */
const WARNA = ZINC[600];
const WARNA_SALAH = ROSE[300];

const L = 800;
const T = 240;
const KIRI = 40;
const KANAN = 16;
const ATAS = 16;
const BAWAH = 34;

/**
 * Detik jadi "7 menit 12 detik".
 *
 * Detiknya tetap disebut, tidak dibulatkan ke menit: pembanding jumlah aba-aba
 * dihitung dari detiknya, jadi angka yang dibulatkan tidak bisa dicocokkan lagi
 * dengan lembar kerja HRD.
 */
function tulisDurasi(detik: number): string {
  const m = Math.floor(detik / 60);
  const d = detik % 60;
  if (m === 0) return `${d} detik`;
  return d === 0 ? `${m} menit` : `${m} menit ${d} detik`;
}

export function KraepelinGridProfile({
  segmen,
  jumlahSoal,
  dikerjakan,
  benar,
  salah,
  akurasi,
  belumDijawab,
  jumlahPindah,
  soalTerakhir,
  skorKecepatan,
  skorKetelitian,
  skorNol,
  penandaSeharusnya,
  selisihPindah,
  totalSalah,
  benarDinilai,
  salahDinilai,
  koreksiPindah = false,
  waktuPengerjaanDetik,
  kehabisanSoal = false,
  normaNama,
  normaVersi,
  tanpaKotakPindah = false,
  tafsir: tafsirProp,
  untukUser = false,
}: {
  /**
   * Halaman user `/u` (M3b, K-A): "9 pola" tidak digambar — HRD saja. "4 hal
   * yang dihindari" tampil di kedua tempat (K-B).
   */
  untukUser?: boolean;
  /** Versi tafsir hasil ini — 49 kombinasi dan catatannya. */
  tafsir?: IsiTafsirKraepelin;
  segmen: TitikSegmen[];
  jumlahSoal: number;
  dikerjakan: number;
  benar: number;
  salah: number;
  akurasi: number;
  belumDijawab: number;
  jumlahPindah: number;
  soalTerakhir: number;
  /** Skor 1..7 hasil konversi norma. Null = tidak ada norma yang cocok. */
  skorKecepatan: number | null;
  skorKetelitian: number | null;
  /** Kolom antara pada lembar kerja HRD. */
  skorNol: number;
  penandaSeharusnya: number | null;
  selisihPindah: number;
  totalSalah: number;
  /**
   * Angka yang BENAR-BENAR dicocokkan ke tabel norma.
   *
   * Sama dengan benar/salah pada v1 (perpindahan otomatis). Pada v2 sudah
   * dikoreksi selisih pindah — dan kalau kartu ini tetap menyebut angka
   * mentahnya sebagai dasar skor, HRD membaca "99 jawaban benar" di sebelah
   * skala yang sebenarnya dihitung dari angka lain.
   *
   * Boleh kosong: hasil yang dihitung sebelum kolom ini ada tidak memilikinya.
   */
  benarDinilai?: number;
  salahDinilai?: number;
  koreksiPindah?: boolean;
  /**
   * Berapa lama kandidat BENAR-BENAR mengerjakan, detik.
   *
   * Diminta HRD (8 September 2026) supaya jumlah pindah dan lamanya pengerjaan
   * bisa dicocokkan tangan dengan lembar kerjanya. Sejak formula v3 ia bukan
   * sekadar keterangan: dari angka inilah "penanda seharusnya" diturunkan.
   *
   * Boleh kosong — hasil yang dihitung sebelum kolom ini ada tidak memilikinya.
   */
  waktuPengerjaanDetik?: number;
  /** Seluruh soal habis sebelum waktunya. Membedakan "cepat" dari "kehabisan waktu". */
  kehabisanSoal?: boolean;
  normaNama: string | null;
  normaVersi: number | null;
  /**
   * Layar ini sudah menampilkan peringatan engine ("Perlu diperhatikan") yang
   * menyebut selisih PINDAH yang sama — kotak amber di bawah skala tidak
   * digambar lagi (M3c 6b, layar HRD). `/u` tidak menampilkan peringatan.
   */
  tanpaKotakPindah?: boolean;
}) {
  const [lihatTabel, setLihatTabel] = useState(false);
  const [sorot, setSorot] = useState<number | null>(null);

  const adaGrafik = segmen.length >= 2;

  const nilai = segmen.map((s) => s.benar);
  // Sumbu mengikuti batang TUMPUK (benar + salah), bukan benar saja (M3).
  const maks = Math.max(1, ...segmen.map((s) => s.benar + s.salah));
  const rata = nilai.length > 0 ? nilai.reduce((a, b) => a + b, 0) / nilai.length : 0;

  const lebarPlot = L - KIRI - KANAN;
  const tinggiPlot = T - ATAS - BAWAH;
  const lebarSlot = lebarPlot / Math.max(1, segmen.length);
  // Jarak 2px antar batang; batang tipis lebih mudah dibandingkan daripada blok
  // tebal yang saling menempel.
  const lebarBatang = Math.max(3, Math.min(48, lebarSlot - 2));

  const y = (v: number) => ATAS + tinggiPlot - (v / maks) * tinggiPlot;
  const xSlot = (i: number) => KIRI + i * lebarSlot;

  // Garis bantu sumbu Y: 4 tingkat, dibulatkan supaya angkanya tidak berkoma.
  const tingkat = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maks * f));
  const tingkatUnik = [...new Set(tingkat)];

  /**
   * Hasil lama tidak menyimpan kedua angka ini — ia dihitung sebelum kolomnya
   * ada. Jatuh kembali ke angka mentah, yang memang nilainya sama pada bentuk
   * perpindahan otomatis.
   */
  const dinilaiBenar = benarDinilai ?? benar;
  const dinilaiSalah = salahDinilai ?? salah;

  /**
   * BUG-029: bawaan berkas repo (75 KB) dimuat DINAMIS, hanya kalau hasil ini
   * tidak membawa versi tafsir (database belum punya versi). Dulu diimpor
   * statis, jadi ikut ke bundel setiap halaman yang memuat kartu ini.
   */
  const [bawaan, setBawaan] = useState<IsiTafsirKraepelin | null>(null);
  useEffect(() => {
    if (tafsirProp) return;
    let hidup = true;
    void import('@/lib/kraepelin-interpretasi').then((m) => {
      if (hidup) setBawaan(m.TAFSIR_KRAEPELIN_BAWAAN);
    });
    return () => {
      hidup = false;
    };
  }, [tafsirProp]);
  const tafsir = tafsirProp ?? bawaan;
  const interpretasi = tafsir ? pilihKombinasiKraepelin(skorKetelitian, skorKecepatan, tafsir) : null;

  return (
    <div className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
      <h2 className="text-isi font-semibold text-tinta">Hasil Kraepelin (bentuk kotak)</h2>
      <p className="mt-1 text-meta text-tinta-redup">
        Menemukan dua angka bergaris bawah di antara pengecoh, lalu menjumlahkannya. Soal yang
        dilewati saat perpindahan bagian tidak dihitung benar maupun salah.
      </p>

      {/* Dua skala inilah hasil resminya; angka mentah di bawahnya pendukung.

          Yang disebut sebagai dasar adalah angka yang BENAR-BENAR dicocokkan ke
          tabel norma, bukan angka mentahnya. Pada bentuk perpindahan manual
          keduanya bisa berbeda, dan menyebut angka mentah di sebelah skala yang
          dihitung dari angka lain membuat HRD mengira ada salah hitung. */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Skala
          label="Kecepatan"
          skor={skorKecepatan}
          dasar={
            dinilaiBenar === benar
              ? `${benar} jawaban benar`
              : `${dinilaiBenar} jawaban benar (dari ${benar}, dikoreksi jumlah pindah)`
          }
        />
        <Skala
          label="Ketelitian"
          skor={skorKetelitian}
          dasar={
            dinilaiSalah === salah
              ? `${salah} jawaban salah`
              : `${dinilaiSalah} jawaban salah (dari ${salah}, ditambah selisih pindah)`
          }
        />
      </div>

      {koreksiPindah && selisihPindah > 0 && !tanpaKotakPindah && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
          <strong>
            Tombol PINDAH ditekan {jumlahPindah} kali dari {penandaSeharusnya ?? '?'} yang
            seharusnya.
          </strong>{' '}
          Selisihnya ikut menentukan nilai: kekurangan memindahkan sebanyak itu dari benar ke
          salah, kelebihan menambah salah. Angka mentahnya tetap terbaca di tabel bawah — yang
          turun bukan hitungannya, melainkan jumlah pindahnya.
        </p>
      )}

      {/* Interpretasi kombinasi Ketelitian × Kecepatan (naskah HRD versi
          17 September 2026), apa adanya — lihat `src/lib/kraepelin-interpretasi.ts`.
          Tidak tampil kalau salah satu skor belum bisa ditentukan. */}
      {interpretasi ? (
        // Kartu tafsir NETRAL (aturan F, M3) — kalimatnya dari tafsir, apa adanya.
        <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-isi font-semibold text-tinta">
            {interpretasi.judul}{' '}
            <span className="font-normal text-tinta-redup">
              · Ketelitian {interpretasi.ketelitian} &amp; Kecepatan {interpretasi.kecepatan}
            </span>
          </p>
          <dl className="mt-2 space-y-2 text-isi leading-relaxed text-zinc-700">
            <BagianInterpretasi label="Profil umum" isi={interpretasi.profilUmum} />
            <BagianInterpretasi label="Pola kerja" isi={interpretasi.polaKerja} />
            <BagianInterpretasi label="Implikasi terhadap pekerjaan" isi={interpretasi.implikasi} />
            <BagianInterpretasi label="Rekomendasi untuk tim rekrutmen" isi={interpretasi.rekomendasi} />
          </dl>
          <p className="mt-3 border-t border-zinc-200 pt-2 text-meta leading-relaxed text-tinta-redup">
            <strong>Catatan penting:</strong> {tafsir?.catatan}
          </p>
        </div>
      ) : null}

      {/* "Hal yang perlu dihindari saat membaca hasil" (bagian 5 dokumen HRD,
          M3b — K-B): HRD DAN /u, sebagai catatan di bawah hasil. Kalimatnya
          dari versi tafsir milik hasil ini, apa adanya. */}
      {interpretasi && tafsir && Array.isArray(tafsir.halDihindari) && tafsir.halDihindari.length > 0 && (
        <div className="mt-3 rounded-lg border border-zinc-200 p-3">
          <p className="text-label font-semibold uppercase tracking-label text-soil">
            Hal yang perlu dihindari saat membaca hasil
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-meta leading-relaxed text-zinc-700">
            {tafsir.halDihindari.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}

      {/* "9 pola" ringkasan (bagian 4 dokumen HRD, M3b — K-A): HRD SAJA,
          terlipat; pola kandidat ini ditandai lewat pencocok yang sama dengan
          pemeriksa versi tafsir (`polaKraepelin`). */}
      {!untukUser && interpretasi && tafsir && Array.isArray(tafsir.ringkasanPola) && tafsir.ringkasanPola.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-meta text-tinta-redup">
            Ringkasan {tafsir.ringkasanPola.length} pola Ketelitian × Kecepatan
          </summary>
          {tafsir.pengantarPola && (
            <p className="mt-2 text-meta leading-relaxed text-zinc-700">{tafsir.pengantarPola}</p>
          )}
          <ul className="mt-2 space-y-1.5">
            {tafsir.ringkasanPola.map((p, i) => {
              const milikKandidat = i === polaKraepelin(skorKetelitian, skorKecepatan, tafsir.ringkasanPola);
              return (
                <li
                  key={i}
                  className={`rounded-lg border px-3 py-2 text-meta leading-relaxed ${
                    milikKandidat ? 'border-zinc-400 bg-zinc-100 text-tinta' : 'border-zinc-200 text-zinc-700'
                  }`}
                >
                  <span className="font-semibold">{p.kombinasi}</span> — {p.sebutan}
                  {milikKandidat && (
                    <span className="ml-2 rounded-full bg-zinc-700 px-2 py-0.5 text-label font-semibold text-white">
                      pola kandidat ini
                    </span>
                  )}
                  <span className="mt-0.5 block">{p.interpretasi}</span>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      {/* Kolom-kolom antara pada lembar kerja HRD. Ditampilkan supaya hasil di
          layar bisa disandingkan baris demi baris dengan berkas Excel mereka —
          tapi ketiganya TIDAK ikut menentukan nilai di aplikasi. */}
      <details className="mt-3">
        <summary className="cursor-pointer text-meta text-tinta-redup">
          Angka pembanding lembar kerja (tidak menentukan nilai)
        </summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-meta">
            <tbody className="tabular-nums">
              <HitungBaris
                label="Benar"
                nilai={benar}
                rumus="jawaban cocok dengan kuncinya — dasar Kecepatan"
                tebal
              />
              <HitungBaris
                label="Salah"
                nilai={salah}
                rumus="jawaban tidak cocok — dasar Ketelitian"
                tebal
              />
              <HitungBaris label="Jumlah pindah" nilai={jumlahPindah} rumus="soal yang hangus jadi penanda" />
              <HitungBaris label="Skor 0" nilai={skorNol} rumus={`${jumlahPindah} pindah + ${salah} salah`} />
              <HitungBaris
                label="Selisih pindah"
                nilai={selisihPindah}
                rumus={
                  penandaSeharusnya === null
                    ? 'tidak bisa dihitung — config belum diisi'
                    : `${penandaSeharusnya} − ${jumlahPindah}`
                }
              />
              <HitungBaris label="Total salah" nilai={totalSalah} rumus={`${salah} + ${selisihPindah}`} />
            </tbody>
          </table>
        </div>
        {koreksiPindah ? (
          <p className="mt-2 text-meta text-tinta-redup">
            Pada bentuk ini kandidat sendiri yang menekan PINDAH, jadi{' '}
            <strong>selisihnya IKUT menentukan nilai</strong>. Kekurangan memindahkan sebanyak itu
            dari benar ke salah — soal yang terjawab karena tidak menekan pindah memang tidak
            pernah jadi haknya, dan tanpa koreksi jumlah benar bisa menembus 99 yang jadi puncak
            skala. Kelebihan hanya menambah salah: soal yang bisa dijawab sudah berkurang dengan
            sendirinya.
          </p>
        ) : (
          <>
            <p className="mt-2 text-meta text-tinta-redup">
              Tiga baris terakhir <strong>tidak menentukan nilai apa pun</strong> pada bentuk ini —
              ada di sini supaya bisa disandingkan dengan berkas Excel HRD. Pada tes manual,
              selisih pindah ikut menambah jumlah salah; pada bentuk perpindahan otomatis tidak,
              karena kandidat hanya bisa berkelebihan <strong>waktu</strong>, bukan berkelebihan
              soal — dan sisa waktu tidak bisa dipakai apa-apa karena jawaban sebelumnya tidak
              bisa dikoreksi.
            </p>
            <p className="mt-1 text-meta text-tinta-redup">
              Akibatnya, untuk angka mentah yang sama, <strong>nilai ketelitian di sini bisa
              berbeda dari hitungan Excel</strong>. Itu bukan salah hitung.
            </p>
          </>
        )}
      </details>

      {/* Hanya v1 (perpindahan OTOMATIS). Di sana selisih pindah memang tidak
          menyentuh nilai, jadi kalimat "nilainya tidak dikurangi" benar. Pada
          v2/v3 ia menyesatkan — kotak amber di atas yang bicara, dan dua
          keterangan yang berlawanan di satu layar membuat keduanya berhenti
          dipercaya. */}
      {!koreksiPindah && selisihPindah > 0 ? (
        <p className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-meta text-zinc-600">
          {soalTerakhir >= jumlahSoal ? (
            <>
              Kandidat menyelesaikan <strong>seluruh {jumlahSoal} soal</strong> sebelum waktunya
              habis, sehingga penanda terjadi {jumlahPindah} kali dari {penandaSeharusnya}. Nilainya
              tidak dikurangi — sisa waktu tidak bisa dipakai apa-apa.
            </>
          ) : (
            <>
              Pengerjaan berhenti lebih awal: penanda terjadi {jumlahPindah} kali dari{' '}
              {penandaSeharusnya}, dan hanya <strong>{dikerjakan} soal</strong> yang dijawab.
              Nilainya tidak dikurangi, tapi ketelitian di sini diukur dari jawaban sesedikit itu —
              jangan dibaca setara dengan kandidat yang mengerjakan penuh.
            </>
          )}
        </p>
      ) : null}

      {skorKecepatan === null || skorKetelitian === null ? (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
          Skor yang bertanda &quot;—&quot; belum bisa ditentukan karena tidak ada rentang norma
          yang cocok. Angkanya <strong>tidak</strong> dibulatkan ke rentang terdekat. Periksa{' '}
          <code>prisma/data/kraepelin-norma.csv</code> lalu import ulang.
        </p>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Angka label="Dikerjakan" nilai={String(dikerjakan)} catatan={`dari ${jumlahSoal} soal`} />
        <Angka label="Benar" nilai={String(benar)} />
        <Angka label="Salah" nilai={String(salah)} />
        <Angka label="Persen benar" nilai={`${akurasi}%`} catatan="dari yang dikerjakan" />
      </div>

      {/**
       * Rantai tiga angka yang menyusun seluruh hitungannya, ditulis sebagai
       * satu kalimat yang bisa dicocokkan tangan (permintaan HRD, 9 September
       * 2026):
       *
       *   soal dicapai − pindah = soal terjawab
       *
       * Tanpa baris ini, "Dikerjakan 58 dari 130" di atas terbaca seolah 72
       * soal dijawab salah — padahal 41 di antaranya tidak pernah sampai ke
       * layar kandidat, dan memang tidak dihitung apa-apa.
       */}
      {soalTerakhir > 0 && (
        <p className="mt-2 text-meta text-tinta-redup">
          Berjalan sampai soal <strong className="text-zinc-700">{soalTerakhir}</strong> dari{' '}
          {jumlahSoal}; {soalTerakhir} − {jumlahPindah} penanda ={' '}
          <strong className="text-zinc-700">{dikerjakan}</strong> soal terjawab.
          {soalTerakhir < jumlahSoal && (
            <>
              {' '}
              Sisa {jumlahSoal - soalTerakhir} soal tidak pernah terbuka dan{' '}
              <strong className="text-zinc-700">tidak dihitung apa-apa</strong> — bukan benar,
              bukan salah.
            </>
          )}
        </p>
      )}

      {/**
       * Lamanya pengerjaan berdiri SENDIRI, tidak diselipkan di antara empat
       * angka di atas.
       *
       * Sebabnya bukan kerapian: sejak formula v3, angka inilah yang menentukan
       * berapa kali PINDAH yang "seharusnya" terjadi — jadi ia bukan keterangan
       * tambahan melainkan salah satu dasar hitungannya. HRD memakai baris ini
       * untuk mencocokkan tangan dengan lembar kerjanya: lama pengerjaan,
       * jumlah aba-aba, dan jumlah pindah yang benar-benar terjadi, berjajar.
       */}
      {waktuPengerjaanDetik === undefined ? null : (
        <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-isi">
            <span className="text-zinc-600">
              Lama mengerjakan{' '}
              <strong className="text-tinta">{tulisDurasi(waktuPengerjaanDetik)}</strong>
            </span>
            <span className="text-zinc-600">
              Seharusnya pindah{' '}
              <strong className="text-tinta">{penandaSeharusnya ?? '—'}</strong> kali
            </span>
            <span className="text-zinc-600">
              PINDAH ditekan <strong className="text-tinta">{jumlahPindah}</strong> kali
            </span>
          </div>
          {/* Rumusnya ditulis apa adanya supaya bisa dihitung ulang di kepala:
              itulah gunanya baris ini ada. Tanpa rumusnya, HRD hanya bisa
              memercayai angkanya — dan yang tidak bisa dihitung ulang tidak bisa
              dibantah kalau suatu hari terasa keliru. */}
          <p className="mt-1.5 text-meta text-tinta-redup">
            {kehabisanSoal
              ? `Seluruh soal habis sebelum waktunya, jadi pembandingnya mengikuti lamanya ia mengerjakan: ${waktuPengerjaanDetik} detik ÷ 15 detik, dibulatkan ke ATAS, lalu − 1 = ${penandaSeharusnya ?? '—'}. Dibulatkan ke atas karena setiap aba-aba yang sempat berbunyi sudah jadi kewajibannya; dikurangi satu karena aba-aba yang jatuh tepat saat pengerjaannya selesai tidak bisa ditekan.`
              : 'Waktunya habis, jadi pembandingnya sama dengan tes penuh: 480 detik ÷ 15 detik − 1 = 31.'}
          </p>
        </div>
      )}

      {adaGrafik ? (
        <>
          <h3 className="mt-6 text-label font-semibold uppercase tracking-label text-soil">
            Jumlah benar &amp; salah per bagian
          </h3>
          <p className="mt-1 text-meta text-tinta-redup">
            Satu bagian = satu selang waktu antar perpindahan, panjangnya sama untuk semua
            kandidat. Yang dibaca bentuknya: naik di awal berarti pemanasan, turun di akhir
            berarti kelelahan, naik-turun tak beraturan berarti kurang stabil. Bagian ini{' '}
            <strong>tidak masuk</strong> skor Kecepatan maupun Ketelitian.
          </p>
          {/* Legenda BERTULISAN — warna saja bukan keterangan (aturan F).
              "Dilewati saat pindah bagian" belum ada: hitungan per bagiannya
              tidak tersimpan di summary, dan menurunkannya dari jawaban mentah
              adalah aturan hitung kedua — ditunda ke M4. */}
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-meta text-zinc-600">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: WARNA }} aria-hidden />
              Benar
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: WARNA_SALAH }} aria-hidden />
              Salah
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-zinc-400" aria-hidden />
              Rata-rata benar
            </span>
          </p>

          <div className="mt-3 overflow-x-auto">
            <svg
              viewBox={`0 0 ${L} ${T}`}
              className="h-auto w-full min-w-[480px]"
              role="img"
              aria-label={`Grafik jumlah benar dan salah pada ${segmen.length} bagian pengerjaan.`}
            >
              {tingkatUnik.map((v) => (
                <g key={v}>
                  <line
                    x1={KIRI}
                    x2={L - KANAN}
                    y1={y(v)}
                    y2={y(v)}
                    stroke={ZINC[200]}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                  <text
                    x={KIRI - 8}
                    y={y(v) + 4}
                    textAnchor="end"
                    className="fill-zinc-400"
                    style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {v}
                  </text>
                </g>
              ))}


              {segmen.map((s, i) => {
                // Tumpuk: benar di dasar, salah di atasnya. Angka keduanya
                // apa adanya dari `summary.segmen` — tidak ada yang dihitung.
                const tinggiBenar = Math.max(0, ATAS + tinggiPlot - y(s.benar));
                const tinggiSalah = Math.max(0, y(s.benar) - y(s.benar + s.salah));
                const x = xSlot(i) + (lebarSlot - lebarBatang) / 2;
                const redup = sorot === null || sorot === i ? 1 : 0.45;
                return (
                  <g key={s.nomor} opacity={redup}>
                    <rect x={x} y={y(s.benar)} width={lebarBatang} height={tinggiBenar} fill={WARNA} />
                    {tinggiSalah > 0 && (
                      <rect
                        x={x}
                        y={y(s.benar + s.salah)}
                        width={lebarBatang}
                        height={tinggiSalah}
                        fill={WARNA_SALAH}
                      />
                    )}
                  </g>
                );
              })}

              {/* Garis putus-putus khusus untuk rujukan, bukan untuk data.
                  Digambar SESUDAH batang (M3) — batang tumpuk menutupinya
                  kalau digambar lebih dulu. Labelnya berbingkai putih supaya
                  tetap terbaca di atas batang. */}
              <line
                x1={KIRI}
                x2={L - KANAN}
                y1={y(rata)}
                y2={y(rata)}
                stroke={ZINC[400]}
                strokeWidth={1}
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
              <text
                x={KIRI + 4}
                y={y(rata) - 5}
                className="fill-zinc-600"
                stroke="white"
                strokeWidth={3}
                paintOrder="stroke"
                pointerEvents="none"
                style={{ fontSize: 11 }}
              >
                rata-rata benar {Math.round(rata * 10) / 10}
              </text>

              {/* Bidang tangkap menutupi seluruh slot, bukan cuma batangnya —
                  batang pendek nyaris tidak bisa disentuh kalau tidak begini. */}
              {segmen.map((s, i) => (
                <rect
                  key={`hit-${s.nomor}`}
                  x={xSlot(i)}
                  y={ATAS}
                  width={lebarSlot}
                  height={tinggiPlot}
                  fill="transparent"
                  onMouseEnter={() => setSorot(i)}
                  onMouseLeave={() => setSorot(null)}
                >
                  <title>
                    {`Bagian ${s.nomor} (soal ${s.dariSoal}–${s.sampaiSoal}): ` +
                      `${s.benar} benar, ${s.salah} salah, ${s.dikerjakan} dikerjakan`}
                  </title>
                </rect>
              ))}

              {segmen.map((s, i) =>
                // Label langsung hanya pada bagian pertama, terakhir, dan yang
                // sedang disorot. Angka di setiap batang membuat grafiknya jadi
                // tabel yang sulit dibaca.
                i === 0 || i === segmen.length - 1 || sorot === i ? (
                  <text
                    key={`lbl-${s.nomor}`}
                    x={xSlot(i) + lebarSlot / 2}
                    y={T - BAWAH + 16}
                    textAnchor="middle"
                    className="fill-zinc-500"
                    style={{ fontSize: 11, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {s.nomor}
                  </text>
                ) : null,
              )}

              <text
                x={KIRI + lebarPlot / 2}
                y={T - 4}
                textAnchor="middle"
                className="fill-zinc-400"
                style={{ fontSize: 10 }}
              >
                bagian ke-
              </text>
            </svg>
          </div>

          <button
            type="button"
            onClick={() => setLihatTabel((v) => !v)}
            className="mt-2 text-meta text-tinta-redup underline"
          >
            {lihatTabel ? 'Sembunyikan tabel' : 'Lihat sebagai tabel'}
          </button>

          {lihatTabel ? (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-meta">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-tinta-redup">
                    <th className="py-1 pr-3 font-medium">Bagian</th>
                    <th className="py-1 pr-3 font-medium">Soal</th>
                    <th className="py-1 pr-3 text-right font-medium">Dikerjakan</th>
                    <th className="py-1 pr-3 text-right font-medium">Benar</th>
                    <th className="py-1 text-right font-medium">Salah</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {segmen.map((s) => (
                    <tr key={s.nomor} className="border-b border-zinc-100">
                      <td className="py-1 pr-3">{s.nomor}</td>
                      <td className="py-1 pr-3">
                        {s.dariSoal}–{s.sampaiSoal}
                      </td>
                      <td className="py-1 pr-3 text-right">{s.dikerjakan}</td>
                      <td className="py-1 pr-3 text-right">{s.benar}</td>
                      <td className="py-1 text-right">{s.salah}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      ) : (
        <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
          Grafik per bagian tidak bisa dibuat: perpindahan baru terjadi{' '}
          {jumlahPindah === 0 ? 'nol kali' : `${jumlahPindah} kali`}, sedangkan grafik butuh minimal
          dua bagian. Karena perpindahan berjalan otomatis, ini biasanya berarti pengerjaannya
          berhenti sangat cepat.
        </p>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-zinc-200 pt-3 text-meta sm:grid-cols-3">
        <Baris label="Soal tersedia" nilai={String(jumlahSoal)} />
        <Baris label="Soal terakhir dibuka" nilai={soalTerakhir > 0 ? String(soalTerakhir) : '—'} />
        <Baris label="Belum dibuka" nilai={String(belumDijawab)} />
        <Baris label="Soal hangus jadi penanda" nilai={`${jumlahPindah}`} />
        <Baris label="Jumlah bagian" nilai={String(Math.max(1, segmen.length))} />
        <Baris
          label="Lama mengerjakan"
          nilai={waktuPengerjaanDetik === undefined ? '—' : tulisDurasi(waktuPengerjaanDetik)}
        />
      </dl>

      <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-meta text-zinc-600">
        {normaNama ? (
          <>
            Skor 1–7 berasal dari <strong>{normaNama}</strong> versi {normaVersi}. Batas rentangnya
            milik psikolog dan tersimpan sebagai data, bukan di dalam program — kalau HRD
            merevisinya, hasil ini bisa dihitung ulang tanpa mengubah aplikasi.
          </>
        ) : (
          <>
            Tidak ada tabel norma aktif, jadi skor 1–7 tidak bisa ditentukan. Jalankan{' '}
            <code>npm run import:kraepelin-norma</code>, lalu tekan &quot;Hitung ulang&quot;.
          </>
        )}
      </p>
    </div>
  );
}

/**
 * Satu skala 1..7.
 *
 * Batangnya tujuh petak, terisi sampai skornya. Angka 5 sendirian tidak
 * memberitahu apa pun kalau pembacanya tidak ingat skalanya sampai berapa —
 * petak yang terlihat penuh sebagian menjawabnya tanpa perlu keterangan.
 */
function Skala({
  label,
  skor,
  dasar,
}: {
  label: string;
  skor: number | null;
  dasar: string;
}) {
  const nilai = skor ?? 0;
  return (
    <div className="rounded-lg border border-zinc-200 p-3">
      <p className="text-meta text-tinta-redup">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-tinta">
        {skor === null ? '—' : skor}
        {skor === null ? null : <span className="text-dasar font-normal text-zinc-400"> / 7</span>}
      </p>

      <div className="mt-2 flex gap-1" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <span
            key={i}
            className="h-1.5 flex-1 rounded-sm"
            style={{ backgroundColor: i < nilai ? WARNA : ZINC[200] }}
          />
        ))}
      </div>

      <p className="mt-2 text-meta text-tinta-redup">{dasar}</p>
      <p className="text-meta text-tinta-redup">7 = terbaik</p>
    </div>
  );
}

function Angka({
  label,
  nilai,
  catatan,
  besar,
}: {
  label: string;
  nilai: string;
  catatan?: string;
  besar?: boolean;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 p-3">
      <p className="text-meta text-tinta-redup">{label}</p>
      {/* Angka utama sengaja TANPA tabular-nums: bentuk proporsional lebih enak
          dibaca saat berdiri sendiri; tabular hanya untuk yang berjajar. */}
      <p className={`mt-1 font-semibold text-tinta ${besar ? 'text-judul' : 'text-judul-modal'}`}>
        {nilai}
      </p>
      {catatan ? <p className="mt-0.5 text-meta text-tinta-redup">{catatan}</p> : null}
    </div>
  );
}

function HitungBaris({
  label,
  nilai,
  rumus,
  tebal,
}: {
  label: string;
  nilai: number;
  rumus: string;
  tebal?: boolean;
}) {
  return (
    <tr className="border-b border-zinc-100">
      <td className={`py-1 pr-3 ${tebal ? 'font-semibold text-tinta' : 'text-zinc-600'}`}>
        {label}
      </td>
      <td className={`py-1 pr-4 text-right ${tebal ? 'font-semibold' : ''} text-tinta`}>
        {nilai}
      </td>
      <td className="py-1 text-zinc-400">{rumus}</td>
    </tr>
  );
}

function BagianInterpretasi({ label, isi }: { label: string; isi: string }) {
  return (
    <div>
      <dt className="text-meta font-semibold uppercase tracking-label text-soil">{label}</dt>
      <dd className="mt-0.5">{isi}</dd>
    </div>
  );
}

function Baris({ label, nilai }: { label: string; nilai: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-tinta-redup">{label}</dt>
      <dd className="tabular-nums text-tinta">{nilai}</dd>
    </div>
  );
}
