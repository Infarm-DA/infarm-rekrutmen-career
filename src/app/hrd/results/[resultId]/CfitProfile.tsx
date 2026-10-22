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
  jawabanKurangLengkap,
  normaNama,
  normaVersi,
  tafsir = TAFSIR_CFIT_BAWAAN,
}: {
  /** Versi tafsir hasil ini — kategori, ambang, dan catatannya. */
  tafsir?: IsiTafsirCfit;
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
   * Hasil lama yang dihitung sebelum 2 September 2026 tidak punya bidang ini —
   * karena itu bawaannya nol, bukan penolakan.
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
          {iq !== null ? (
            <p className="mt-1 font-mono text-5xl font-semibold tabular-nums text-brand-800">
              {iq}
              {/* Ambang batas HRD ditulis di sebelahnya — "80/90". */}
              <span className="text-judul text-zinc-400">/{tafsir.ambang}</span>
            </p>
          ) : iqBerupaBatas ? (
            <p className="mt-1 font-mono text-3xl font-semibold text-brand-800">
              {iqTeks}
              <span className="text-judul-modal text-zinc-400">/{tafsir.ambang}</span>
            </p>
          ) : (
            <p className="mt-1 font-mono text-5xl font-semibold tabular-nums text-zinc-300">—</p>
          )}

          {iqBerupaBatas && (
            <p className="mt-1 max-w-xs text-meta text-zinc-600">
              Untuk {benar} jawaban benar, tabel HRD memberi <strong>batas</strong>, bukan angka.
              Bukan kekurangan aplikasi — angka persisnya memang tidak ada, jadi hasil ini tidak
              bisa disandingkan sebagai angka dengan kandidat lain.
            </p>
          )}
          {iq === null && !iqBerupaBatas && (
            <p className="mt-1 max-w-xs text-meta text-amber-700">
              Tabel konversi tidak punya baris untuk {benar} jawaban benar. Ini semestinya tidak
              mungkin — lihat peringatan di atas. Angkanya <strong>tidak ditebak</strong>.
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
        <div className="mt-4 rounded-lg border border-brand-300 bg-brand-50 p-4">
          <p className="text-isi font-semibold text-brand-800">
            {bacaan.kategori.label}{' '}
            <span className="font-normal text-brand-800">· IQ {bacaan.kategori.rentang}</span>
          </p>
          <p className="mt-1 text-isi leading-relaxed text-zinc-700">
            {bacaan.kategori.interpretasi}
          </p>
        </div>
      ) : null}

      <p className="mt-4 text-meta text-tinta-redup">
        Dari {jumlahSoal} soal, {dapatDinilai} bisa dinilai. IQ dihitung dari{' '}
        <strong>jumlah benar saja</strong> — jawaban salah tidak mengurangi apa pun, dan tiap bagian
        tidak punya bobot sendiri.
        {soalKunciGanda > 0 && (
          <>
            {' '}
            {soalKunciGanda} soal punya lebih dari satu kunci; kandidat harus memilih semua
            hurufnya, dan dihitung benar hanya kalau semuanya tepat.
          </>
        )}
        {/* Yang menjawab kurang dari yang diminta disebut TERPISAH, bukan
            dilebur ke jumlah salah. Kalau angkanya besar, yang keliru hampir
            selalu bukan kemampuan kandidat melainkan pemahamannya atas
            instruksi bagian itu — dan itu keterangan yang mengubah keputusan. */}
        {(jawabanKurangLengkap ?? 0) > 0 && (
          <>
            {' '}
            <span className="text-amber-700">
              {jawabanKurangLengkap} di antaranya dijawab dengan huruf yang kurang dari yang
              diminta, jadi dihitung salah.
            </span>
          </>
        )}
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
                  <th className="py-2 pr-3 text-right">Kosong</th>
                  <th className="py-2 text-right">Benar dari soalnya</th>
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
                      <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">
                        {b.jumlahSoal - b.dijawab}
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

      <p className="mt-4 text-meta text-tinta-redup">
        {normaNama
          ? `Tabel konversi: ${normaNama} v${normaVersi}.`
          : 'Tidak ada tabel konversi aktif, jadi IQ tidak bisa ditentukan.'}
      </p>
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
