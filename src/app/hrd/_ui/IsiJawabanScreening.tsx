'use client';

import { useState } from 'react';
import { NaskahTampil } from '@/app/_ui/NaskahTampil';
import { bacaRentangRupiah, bacaRupiah, tulisRupiah, adalahJudul } from '@/lib/screening';
import { bacaNilaiJawaban, waktuWib, type BarisJawaban } from '@/lib/screening-tampil';

/**
 * Isi satu jawaban screening: naskah yang disetujui, keterangan tautannya, dan
 * jawaban tiap pertanyaan.
 *
 * Dipisah dari `TinjauJawaban` (27 Agustus 2026) karena isinya sekarang dipakai
 * DUA jendela: tinjauan di tab "Form masuk", dan tab "Hasil form" pada jendela
 * hasil psikotes. Menyalinnya ke jendela kedua berarti dua tempat yang
 * menggambar satu bentuk data — dan yang menyimpang tidak memunculkan error,
 * hanya dua layar yang tidak sepakat tentang jawaban orang yang sama.
 *
 * Yang TIDAK ikut pindah ke sini: tombol keputusan beserta kotak catatannya.
 * Keputusan atas jawaban screening hanya boleh diambil di tab "Form masuk"; di
 * jendela hasil psikotes ia cuma bahan bacaan.
 *
 * **Tidak ada tautan keluar dari komponen ini.** Halaman Progress rekrutmen
 * dirancang supaya seluruh peninjauan selesai di tempat — tautan yang membawa
 * HRD ke halaman kandidat berarti antrean yang sedang dikerjakan hilang.
 */

const judulKecil = 'text-label font-semibold uppercase tracking-wider text-zinc-500';

/**
 * Bagian mana yang digambar.
 *
 * `FORM` dan `UJIAN` dipakai jendela tinjauan yang membelah layarnya jadi dua
 * bidang; `SEMUA` dipakai layar yang memang menampilkannya berurutan.
 *
 * Sengaja satu komponen dengan satu saringan, bukan komponen kedua untuk ujian:
 * cara membaca jawabannya persis sama — rupiah dirapikan, yang wajib tapi
 * kosong ditandai, yang tidak terbaca ditampilkan apa adanya — dan komponen
 * kedua yang menyalin aturan itu pasti menyimpang suatu hari.
 */
export type BagianJawaban = 'SEMUA' | 'FORM' | 'UJIAN';

export default function IsiJawabanScreening({
  baris,
  bagian = 'SEMUA',
}: {
  baris: BarisJawaban;
  bagian?: BagianJawaban;
}) {
  const b = baris;

  // Penomorannya sudah dihitung MENYELURUH di `susunBarisJawaban()`, jadi
  // menyaring di sini tidak menomori ulang apa pun. Itu memang yang dituju:
  // nomor yang dibaca HRD di bidang kanan adalah nomor yang dilihat orang yang
  // mengerjakannya, walau di layar ini ia berdiri sendiri.
  const pertanyaan = b.pertanyaan.filter((p) =>
    bagian === 'SEMUA' ? true : bagian === 'UJIAN' ? p.ujian : !p.ujian,
  );
  const adaUjian = b.pertanyaan.some((p) => p.ujian);
  const hanyaUjian = bagian === 'UJIAN';
  const [naskahTerbuka, setNaskahTerbuka] = useState(false);

  // Pilihan kandidat yang berbeda dari yang tercatat BUKAN kesalahan — itu
  // justru temuan yang perlu diperiksa orang.
  const bedaPosisi =
    b.diisi.posisi &&
    b.lowonganTerbaca?.posisi &&
    b.diisi.posisi.trim().toLowerCase() !== b.lowonganTerbaca.posisi.trim().toLowerCase();
  const bedaJabatan =
    b.diisi.jabatan &&
    b.lowonganTerbaca?.jabatan &&
    b.diisi.jabatan.trim().toLowerCase() !== b.lowonganTerbaca.jabatan.trim().toLowerCase();

  if (hanyaUjian) {
    return (
      <div className="space-y-3">
        {pertanyaan.length === 0 ? (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-600">
            Kandidat ini <strong>tidak diberi ujian tulis</strong>. Lowongannya memang tidak
            memasang ujian di tab Pemetaan lowongan saat tautannya diterbitkan.
          </p>
        ) : (
          <KartuJawaban baris={b} pertanyaan={pertanyaan} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
        {(bedaPosisi || bedaJabatan) && (
          <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-isi text-amber-900">
            <strong>Pilihan kandidat berbeda dari yang tercatat.</strong>{' '}
            {bedaJabatan &&
              `Jenjang: tercatat “${b.lowonganTerbaca?.jabatan}”, dipilih “${b.diisi.jabatan}”. `}
            {bedaPosisi &&
              `Posisi: tercatat “${b.lowonganTerbaca?.posisi}”, dipilih “${b.diisi.posisi}”. `}
            Bukan kesalahan — salah satu dari keduanya perlu diperiksa.
          </p>
        )}

        {/* Naskah yang BENAR-BENAR dibaca orang ini. Tertutup secara bawaan:
            yang dikerjakan di jendela ini hampir selalu membaca jawabannya,
            sedangkan naskahnya sama untuk semua pelamar satu lowongan. Yang
            menuntutnya ada adalah pertanyaan "dia menyetujui apa" yang datang
            berbulan-bulan kemudian — dan sebelum ini tidak ada layar mana pun
            yang bisa menjawabnya. */}
        {/* SoW TIDAK disetujui (20 Oktober 2026) — keterangan saja, keputusan
            tetap di HRD (keputusan bagian 4). Kotak amber, bukan merah: tidak
            ada yang salah dengan orangnya, dan "Lanjut" tetap tersedia. */}
        {b.status === 'TIDAK_BERSEDIA' && b.berjawaban && b.naskah && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            <strong>SoW tidak disetujui.</strong> Kandidat mengisi seluruh jawabannya, lalu memilih “
            {b.naskah.judul}” tidak bersedia. Ini keterangan, bukan keputusan — tombol lanjut tetap
            tersedia.
          </p>
        )}

        {/* "Benar X dari Y" — hanya bacaan, tidak pernah menggugurkan. */}
        {b.berjawaban && b.pilihanGanda && (
          <p className="text-isi text-zinc-700">
            Pilihan ganda berkunci: <strong>benar {b.pilihanGanda.benar} dari {b.pilihanGanda.dari}</strong>
            <span className="text-meta text-zinc-500"> · tidak menggugurkan otomatis</span>
          </p>
        )}

        {b.status === 'SETUJU' && b.naskah && (
          <div className="overflow-hidden rounded-xl border border-brand-200 bg-brand-50">
            <button
              onClick={() => setNaskahTerbuka((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-brand-100/50"
            >
              <span className="min-w-0">
                <span className="block text-label font-semibold uppercase tracking-wider text-brand-700">
                  SoW yang disetujui
                </span>
                <span className="mt-0.5 block truncate text-isi font-semibold text-brand-900">
                  {b.naskah.judul}
                  {b.naskah.versi !== null && (
                    <span className="font-normal text-brand-700"> · versi {b.naskah.versi}</span>
                  )}
                </span>
              </span>
              <span className="shrink-0 text-meta font-semibold text-brand-700">
                {naskahTerbuka ? 'Tutup' : 'Baca naskahnya'}
              </span>
            </button>

            {naskahTerbuka && (
              <div className="border-t border-brand-200 bg-white px-4 py-3">
                <NaskahTampil naskah={b.naskah.teks} className="text-isi text-zinc-800" />
              </div>
            )}

            {/* Tulisan tombol yang benar-benar dia tekan, bukan kalimat
                karangan layar ini — naskah dan tombolnya dibekukan bersama. */}
            <p className="border-t border-brand-200 px-4 py-2 text-meta font-semibold text-brand-800">
              ✓ “{b.naskah.labelSetuju}” · {waktuWib(b.dijawabPada)}
            </p>
          </div>
        )}

        <dl className="grid gap-x-6 gap-y-2 text-isi sm:grid-cols-2">
          <Baris label="Tautan diterbitkan">
            {waktuWib(b.dibuatPada)}
            {b.diterbitkanOleh && (
              <span className="text-zinc-400"> · oleh {b.diterbitkanOleh}</span>
            )}
          </Baris>
          <Baris label="Berlaku sampai">{waktuWib(b.berlakuSampai)}</Baris>
          <Baris label="Pertama dibuka">
            {b.pertamaDibuka ? (
              waktuWib(b.pertamaDibuka)
            ) : (
              <span className="text-amber-700">belum pernah dibuka</span>
            )}
          </Baris>
          <Baris label={b.ditolakPada ? 'Menyatakan tidak bersedia' : 'Dijawab'}>
            {waktuWib(b.ditolakPada ?? b.dijawabPada)}
          </Baris>
          {b.diisi.jabatan && <Baris label="Jenjang dipilih">{b.diisi.jabatan}</Baris>}
          {b.diisi.posisi && <Baris label="Posisi dipilih">{b.diisi.posisi}</Baris>}
          {b.posisiDiketik && <Baris label="Posisi pada lamaran">{b.posisiDiketik}</Baris>}
          {/* Disebut apa adanya. Tautan tanpa naskah adalah keadaan yang SAH
              sejak 28 Agustus 2026 — tapi pertanyaan "orang ini menyetujui apa"
              tetap datang berbulan-bulan kemudian, dan jawabannya di sini harus
              "tidak ada", bukan baris yang hilang begitu saja. Di tautan
              seperti ini, "dijawab" berarti mengirim jawabannya — bukan
              menyetujui sesuatu. */}
          {b.naskah === null && (
            <Baris label="SoW">
              <span className="text-zinc-500">tidak ada — lowongan ini tanpa SoW</span>
            </Baris>
          )}
          {/* Disebut apa adanya, bukan dihilangkan. "Tidak diuji" adalah
              keterangan yang perlu dibaca orang yang memutuskan — baris yang
              tidak ada tidak bisa membedakannya dari "ujiannya belum dibaca". */}
          {bagian === 'FORM' && !adaUjian && (
            <Baris label="Ujian tulis">
              <span className="text-zinc-500">tidak diberikan</span>
            </Baris>
          )}
        </dl>

        {b.alasanTolak && (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
            <strong>Alasan tidak bersedia:</strong> {b.alasanTolak}
          </p>
        )}

        {/* Satu pertanyaan = satu kartu, bukan satu baris tabel. Pada tabel dua
            kolom, pertanyaan memakan separuh lebar dan jawaban panjang terjepit
            di separuh sisanya — padahal justru jawabannya yang dibaca. */}
        {/* `berjawaban`, bukan `status === 'SETUJU'` (20 Oktober 2026): yang
            tidak menyetujui SoW tetap mengirim jawabannya. */}
        {b.berjawaban && pertanyaan.length > 0 && (
          <div className="space-y-3">
            <h3 className={judulKecil}>
              Jawaban pertanyaan ({pertanyaan.filter((p) => !adalahJudul(p.bentuk)).length})
            </h3>
            <KartuJawaban baris={b} pertanyaan={pertanyaan} />
          </div>
        )}

        {b.tinjauan && (
          <p className="text-meta text-zinc-500">
            Diputuskan {waktuWib(b.tinjauan.pada)}
            {b.tinjauan.oleh && ` oleh ${b.tinjauan.oleh}`}
            {b.tinjauan.catatan && ` · catatan: ${b.tinjauan.catatan}`}
          </p>
        )}
    </div>
  );
}

/**
 * Deretan kartu jawaban. Dipisah supaya bidang kiri dan bidang kanan
 * menggambarnya dengan cara yang sama persis.
 */
function KartuJawaban({
  baris: b,
  pertanyaan,
}: {
  baris: BarisJawaban;
  pertanyaan: BarisJawaban['pertanyaan'];
}) {
  return (
    <>
            {pertanyaan.map((p, i) => {
              // Judul bagian ditampilkan sebagai judul, bukan sebagai kartu
              // pertanyaan yang jawabannya kosong — kalau jadi kartu, tiap
              // bagian menambah satu baris "tidak dijawab" yang terbaca seperti
              // kelalaian kandidat.
              if (adalahJudul(p.bentuk)) {
                return (
                  <h4
                    key={p.id}
                    className="border-t border-zinc-200 pt-3 text-isi font-semibold text-zinc-800"
                  >
                    {p.label}
                  </h4>
                );
              }

              const nilai = bacaNilaiJawaban(b.jawaban, p.id);
              // Judul form disebut sekali di kartu pertama tiap form. Menuliskan
              // "Form: X" di dua belas kartu berturut-turut hanya jadi derau,
              // sedangkan yang perlu terlihat adalah tempat pergantiannya.
              //
              // Dibandingkan terhadap daftar yang SUDAH disaring, bukan terhadap
              // daftar penuh: kalau terhadap yang penuh, kartu pertama di bidang
              // kanan bisa kehilangan judulnya hanya karena pertanyaan sebelumnya
              // — yang tidak tampil di bidang itu — kebetulan berasal dari form
              // yang judulnya sama.
              const formBaru = i === 0 || pertanyaan[i - 1].formJudul !== p.formJudul;
              return (
                <div key={p.id}>
                  {formBaru && (
                    <p className="mb-1.5 mt-1 text-label font-semibold uppercase tracking-label text-soil">
                      {p.peran === 'UJIAN' ? 'Ujian' : p.peran === 'PRESCREENING' ? 'Prescreening' : 'Form'}:{' '}
                      {p.formJudul}
                      {p.formVersi !== null && ` · v${p.formVersi}`}
                    </p>
                  )}
                  <div className="rounded-xl border border-zinc-200 bg-white p-3.5">
                    <p className="text-isi font-semibold text-zinc-800">
                      <span className="text-zinc-400">{p.nomor}.</span> {p.label}
                      {p.wajib && <span className="ml-1 text-meta text-zinc-400">(wajib)</span>}
                      {/* Tanda benar/salah per soal berkunci — kata, bukan warna saja. */}
                      {p.benar !== null && (
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-label font-semibold ${
                            p.benar ? 'bg-brand-100 text-brand-800' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {p.benar ? 'benar' : `salah · kunci: ${p.kunci.join(', ')}`}
                        </span>
                      )}
                    </p>
                    {nilai !== null ? (
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-zinc-50 p-2.5 text-isi text-tinta">
                        {tampilkanNilai(p.bentuk, nilai)}
                      </p>
                    ) : (
                      // Pertanyaan tidak wajib yang dilewati bukan kekeliruan;
                      // yang wajib tapi kosong berarti ada yang salah, dan
                      // bedanya harus terlihat.
                      <p
                        className={`mt-2 text-isi italic ${
                          p.wajib ? 'text-amber-700' : 'text-zinc-400'
                        }`}
                      >
                        {p.wajib ? 'wajib, tapi kosong' : 'tidak dijawab'}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
    </>
  );
}

/**
 * Nilai jawaban sebagaimana dibaca HRD.
 *
 * Rupiah dirapikan jadi "Rp 15.000.000" — yang tersimpan angka bulat, dan
 * deretan angka tanpa pemisah adalah cara paling mudah salah membaca satu nol.
 *
 * Nilai yang **tidak terbaca ditampilkan apa adanya**, bukan disembunyikan atau
 * diganti tanda hubung: baris yang tersimpan sebelum bentuknya berubah adalah
 * hal yang perlu dilihat HRD, bukan hal yang perlu dirapikan dari layarnya.
 */
function tampilkanNilai(bentuk: BarisJawaban['pertanyaan'][number]['bentuk'], nilai: string) {
  if (bentuk === 'RUPIAH') {
    const angka = bacaRupiah(nilai);
    return angka === null ? nilai : tulisRupiah(angka);
  }
  if (bentuk === 'RENTANG_RUPIAH') {
    const rentang = bacaRentangRupiah(nilai);
    return rentang === null
      ? nilai
      : `${tulisRupiah(rentang.dari)} – ${tulisRupiah(rentang.sampai)}`;
  }
  if (bentuk === 'YA_TIDAK') return nilai === 'YA' ? 'Ya' : nilai === 'TIDAK' ? 'Tidak' : nilai;
  return nilai;
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-label font-semibold uppercase tracking-kolom text-tinta-redup">{label}</dt>
      <dd className="text-zinc-800">{children}</dd>
    </div>
  );
}
