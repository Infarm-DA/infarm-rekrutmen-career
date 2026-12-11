/**
 * Hasil CFIT.
 *
 * Satu angka yang dibaca lebih dulu — IQ — lalu jumlah benar per bagian di
 * bawahnya. Urutannya begitu karena hanya IQ yang punya dasar tabel; sebaran per
 * bagian bacaan tambahan, dan menaruhnya sejajar membuat keduanya terlihat
 * sama-sama resmi.
 *
 * IQ BISA TAMPIL SEBAGAI KETERANGAN, bukan angka. HRD menyatakan kedua ujung
 * tabelnya sebagai batas: 0-6 jawaban benar "di bawah IQ 55", 50 benar "di atas
 * IQ 183". Kartu ini menampilkan keterangan itu apa adanya — bukan angka
 * batasnya, dan bukan "—". Yang perlu dibaca HRD: hasil seperti itu tidak bisa
 * disandingkan sebagai angka dengan kandidat lain, karena angkanya memang tidak
 * ada.
 *
 * "—" hanya muncul kalau tabelnya tidak bicara apa pun tentang jumlah itu, dan
 * itu semestinya tidak terjadi (importer menolak tabel yang berlubang).
 *
 * Server component: tidak ada yang perlu berubah setelah halaman terbuka.
 */

import { TAFSIR_CFIT_BAWAAN, bacaKategoriCfit } from '@/lib/cfit-kategori';
import type { IsiTafsirCfit } from '@/lib/tafsir';

export type BagianCfit = {
  nomor: number;
  label: string;
  /** Lamanya bagian ini, detik. Null kalau hasil lama tidak menyimpannya. */
  detik: number | null;
  jumlahSoal: number;
  dijawab: number;
  benar: number;
  salah: number;
};

export function CfitProfile({
  iq,
  iqTeks,
  iqBerupaBatas,
  benar,
  salah,
  kosong,
  jumlahSoal,
  dapatDinilai,
  bagian,
  soalTanpaKunci,
  soalKunciGanda,
  normaNama,
  normaVersi,
  tafsir = TAFSIR_CFIT_BAWAAN,
  catatanBanding = false,
  tanpaKakiNorma = false,
}: {
  /**
   * Kaki "Tabel konversi: …" tidak digambar — jendela Tinjau hasil sudah
   * menyebut versi norma di bilahnya (M3c 6c). "Tidak ada tabel konversi
   * aktif" TETAP tampil: itu keadaan, bukan pengulangan.
   */
  tanpaKakiNorma?: boolean;
  /** Versi tafsir hasil ini — kategori, ambang, dan catatannya. */
  tafsir?: IsiTafsirCfit;
  /**
   * Catatan kecil di bawah angka IQ: "dari tabel konversi · boleh dibandingkan
   * antar kandidat" (M3, menggantikan kotak hijau di jendela Tinjau hasil).
   * Hanya layar HRD — halaman user tidak memasang catatan cara membaca angka.
   */
  catatanBanding?: boolean;
  /** Angka IQ. Null kalau tabelnya memberi batas, bukan angka. */
  iq: number | null;
  /** Keterangan siap tampil: "IQ 100", "di bawah IQ 55", atau null. */
  iqTeks: string | null;
  /** Tabelnya menjawab, tapi berupa batas. Bukan kesalahan data. */
  iqBerupaBatas: boolean;
  benar: number;
  salah: number;
  kosong: number;
  jumlahSoal: number;
  dapatDinilai: number;
  bagian: BagianCfit[];
  soalTanpaKunci: number;
  /**
   * Soal berkunci ganda yang dijawab, tapi hurufnya kurang dari yang diminta.
   * Sejak M3 TIDAK lagi diulang di paragraf kartu ini: peringatan engine
   * ("… soal berkunci ganda dijawab dengan huruf yang kurang …") sudah tampil
   * sekali di kotak "Perlu diperhatikan". Bidangnya tetap diterima — tombol
   * "Lihat N soal ini" (M4) membacanya.
   */
  jawabanKurangLengkap?: number;
  soalKunciGanda: number;
  normaNama: string | null;
  normaVersi: number | null;
}) {
  /**
   * Kategori & interpretasi HRD (14 September 2026) — dihitung dari angka yang
   * sama dengan yang tampil, lihat `src/lib/cfit-kategori.ts`.
   */
  const bacaan = bacaKategoriCfit({ iq, iqTeks: iqBerupaBatas ? iqTeks : null }, tafsir);

  return (
    <div className="rounded-xl border border-zinc-100 bg-white shadow-kartu p-5">
      <div className="flex flex-wrap items-start gap-6">
        <div>
          <p className="text-label font-semibold uppercase tracking-label text-soil">IQ</p>
          {/*
            Tiga tampilan, dan bedanya harus terbaca dari layar tanpa membuka
            audit trail: angka, batas, atau benar-benar tidak ada.
          */}
          {/* Angkanya warna TINTA, bukan hijau (aturan F, M3): IQ bukan tombol
              dan bukan merek. "/ambang" TETAP — ambangnya data tafsir
              (`cfit-kategori.json`, keputusan HRD 14 September 2026), jadi
              tidak diubah tampilan. */}
          {iq !== null ? (
            <p className="mt-1 font-judul text-[52px] font-bold leading-none tabular-nums text-tinta">
              {iq}
              {/* Ambang batas HRD ditulis di sebelahnya — "80/90". */}
              <span className="text-judul font-semibold text-zinc-400">/{tafsir.ambang}</span>
            </p>
          ) : iqBerupaBatas ? (
            <p className="mt-1 font-judul text-3xl font-bold text-tinta">
              {iqTeks}
              {/* Hasil berupa BATAS: "di bawah IQ 55/90" terbaca seperti pecahan
                  (review HRD 9 Desember 2026). Angka biasa tetap "80/90". */}
              <span className="ml-2 text-judul-modal font-semibold text-zinc-400">· ambang {tafsir.ambang}</span>
            </p>
          ) : (
            <p className="mt-1 font-judul text-[52px] font-bold leading-none tabular-nums text-zinc-300">—</p>
          )}
          {catatanBanding && (
            <p className="mt-1.5 text-meta text-tinta-redup">
              dari tabel konversi · boleh dibandingkan antar kandidat
            </p>
          )}

          {iqBerupaBatas && (
            <p className="mt-1 max-w-xs text-meta text-zinc-600">
              Untuk {benar} jawaban benar, tabel HRD memberi <strong>batas</strong>, bukan angka
              persis. Jadi hasil ini tidak bisa dibandingkan sebagai angka dengan kandidat lain.
            </p>
          )}
          {iq === null && !iqBerupaBatas && (
            <p className="mt-1 max-w-xs text-meta text-amber-700">
              Tabel konversi tidak punya baris untuk {benar} jawaban benar, jadi IQ{' '}
              <strong>belum bisa ditentukan</strong>.
            </p>
          )}
        </div>

        <dl className="grid grid-cols-3 gap-x-6 gap-y-2 text-isi">
          <Angka label="Benar" nilai={benar} tebal />
          <Angka label="Salah" nilai={salah} />
          <Angka label="Tidak dijawab" nilai={kosong} />
        </dl>
      </div>

      {bacaan?.kategori ? (
        // Kartu tafsir NETRAL (aturan F, M3): kategori IQ adalah bacaan, bukan
        // hijau-berarti-baik. Kalimatnya dari tafsir, apa adanya.
        <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-[15px] font-semibold text-tinta">
            {bacaan.kategori.label}{' '}
            <span className="text-isi font-normal text-tinta-redup">· IQ {bacaan.kategori.rentang}</span>
          </p>
          <p className="mt-1 text-isi leading-relaxed text-zinc-700">
            {bacaan.kategori.interpretasi}
          </p>
        </div>
      ) : null}

      <p className="mt-4 text-meta text-tinta-redup">
        Dari {jumlahSoal} soal, {dapatDinilai} bisa dinilai. IQ dihitung dari{' '}
        <strong>jumlah benar saja</strong>. Jawaban salah tidak mengurangi nilai, dan semua bagian
        berbobot sama.
        {soalKunciGanda > 0 && (
          <>
            {' '}
            {soalKunciGanda} soal punya lebih dari satu kunci; kandidat harus memilih semua
            hurufnya, dan dihitung benar hanya kalau semuanya tepat.
          </>
        )}
        {/* "N di antaranya dijawab dengan huruf yang kurang" DIBUANG dari sini
            (M3): peringatan engine yang sama sudah tampil sekali di kotak
            "Perlu diperhatikan" — dua kali menyebut hal yang sama membuat yang
            kedua berhenti dibaca. */}
        {soalTanpaKunci > 0 && (
          <>
            {' '}
            <span className="text-amber-700">
              {soalTanpaKunci} soal tidak punya kunci dan dikeluarkan dari hitungan.
            </span>
          </>
        )}
      </p>

      {bagian.length > 0 && (
        <div className="mt-5 border-t border-zinc-100 pt-4">
          <h3 className="mb-2 text-isi font-semibold">Jumlah benar per bagian</h3>
          <p className="mb-3 text-meta text-tinta-redup">
            Bacaan tambahan, <strong>tidak</strong> ikut menentukan IQ. Jumlah soal{' '}
            <em>dan waktunya</em> berbeda tiap bagian, jadi bandingkan persennya — bukan angkanya.
            Bagian yang waktunya paling pendek wajar terisi paling sedikit.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-isi">
              <thead className="border-b border-zinc-200 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
                <tr>
                  <th className="py-2 pr-3">Bagian</th>
                  <th className="py-2 pr-3 text-right">Benar</th>
                  <th className="py-2 pr-3 text-right">Salah</th>
                  {/* Kolom bilah dan Kosong hilang di bawah 640px (audit tampilan
                      ponsel, 30 Oktober 2026): bilah mengulang kolom %, Kosong =
                      soal − benar − salah (totalnya di kartu atas), dan di layar
                      320px keduanya membuat kolom % terpotong. */}
                  <th className="hidden py-2 pr-3 text-right sm:table-cell">Kosong</th>
                  <th className="hidden w-[34%] py-2 pr-3 sm:table-cell">Grafik benar</th>
                  <th className="py-2 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {bagian.map((b) => {
                  const persen =
                    b.jumlahSoal > 0 ? Math.round((b.benar / b.jumlahSoal) * 100) : null;
                  return (
                    <tr key={b.nomor} className="border-b border-zinc-100 last:border-0">
                      <td className="py-2 pr-3">
                        <span className="text-zinc-400">{b.nomor}.</span> {b.label}
                        <span className="ml-1 text-meta text-tinta-redup">
                          ({b.jumlahSoal} soal
                          {b.detik !== null && `, ${Math.round((b.detik / 60) * 10) / 10} menit`})
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-right font-medium tabular-nums">{b.benar}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">{b.salah}</td>
                      <td className="hidden py-2 pr-3 text-right tabular-nums text-zinc-600 sm:table-cell">
                        {b.jumlahSoal - b.dijawab}
                      </td>
                      {/* Bilah netral (aturan F): persen benar per bagian
                          bukan penilaian baik/buruk — angka yang sama dengan
                          kolom %. */}
                      <td className="hidden py-2 pr-3 sm:table-cell">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100" aria-hidden>
                          <div
                            className="h-full rounded-full bg-zinc-500"
                            style={{ width: `${persen ?? 0}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-2 text-right tabular-nums text-zinc-600">
                        {persen === null ? '—' : `${persen}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Catatan HRD untuk pembaca hasil, apa adanya. Ikut tampil di halaman
          user (/u/) — kalimatnya memang ditujukan kepada HRD & Leader. */}
      <div className="mt-5 border-t border-zinc-100 pt-4">
        <h3 className="mb-2 text-isi font-semibold">
          Catatan penting untuk pembaca hasil (HRD &amp; Leader)
        </h3>
        <ol className="list-decimal space-y-1 pl-5 text-meta leading-relaxed text-zinc-600">
          {tafsir.catatan.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ol>
      </div>

      {!(normaNama && tanpaKakiNorma) && (
        <p className="mt-4 text-meta text-tinta-redup">
          {normaNama
            ? `Tabel konversi: ${normaNama} v${normaVersi}.`
            : 'Tidak ada tabel konversi aktif, jadi IQ tidak bisa ditentukan.'}
        </p>
      )}
    </div>
  );
}

function Angka({ label, nilai, tebal }: { label: string; nilai: number; tebal?: boolean }) {
  return (
    <div>
      <dt className="text-label font-semibold uppercase tracking-kolom text-tinta-redup">{label}</dt>
      <dd className={`font-mono tabular-nums ${tebal ? 'text-judul-modal font-semibold' : 'text-judul-modal'}`}>
        {nilai}
      </dd>
    </div>
  );
}
