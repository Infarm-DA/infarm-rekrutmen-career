'use client';

import { NaskahTampil } from '@/app/_ui/NaskahTampil';
import {
  isianBakuUntuk,
  adalahJudul,
  bacaRentangRupiah,
  bacaRupiah,
  pilihanKunci,
  tulisBulanTahun,
  tulisRupiah,
} from '@/lib/screening';
import {
  bacaBarisKelompok,
  bacaNilaiJawaban,
  bacaPilihanJawaban,
  ringkasJawaban,
  tautanAman,
  waktuWib,
  type BarisJawaban,
} from '@/lib/screening-tampil';

/**
 * Isi satu jawaban screening: naskah yang disetujui, keterangan tautannya, dan
 * jawaban tiap pertanyaan.
 *
 * Dipisah dari `TinjauJawaban` (27 Agustus 2026) karena isinya dipakai DUA
 * jendela: Tinjau jawaban, dan tab "Prescreening"/"Hasil form" pada jendela
 * hasil psikotes. Menyalinnya ke jendela kedua berarti dua tempat yang
 * menggambar satu bentuk data — dan yang menyimpang tidak memunculkan error,
 * hanya dua layar yang tidak sepakat tentang jawaban orang yang sama.
 *
 * **Sejak 21 Oktober 2026 potongannya diekspor** — `KotakSow`,
 * `KartuRingkasan`, `KartuIsianBaku`, `KartuJawaban` — supaya jendela Tinjau
 * jawaban bisa menyusunnya dua kolom (mockup `LolosCV-TinjauJawaban`) TANPA
 * penampil kedua. Ekspor bawaannya tetap menyusun semuanya berurutan.
 *
 * Yang TIDAK ada di sini: tombol keputusan beserta kotak catatannya.
 *
 * **Tautan keluar ke halaman lain aplikasi tetap tidak ada** — seluruh
 * peninjauan selesai di tempat. Yang boleh dibuka hanya TAUTAN JAWABAN
 * kandidat (portofolio, tugas studi kasus), di tab baru, dan hanya http/https
 * (`tautanAman()`): antreannya tidak hilang karena tab ini tidak berpindah.
 */

const judulKecil = 'text-meta font-medium text-tinta-redup';
const labelBagian = 'text-meta font-medium text-tinta-redup';
const KELAS_KARTU_ISI = 'flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3.5';
const lencana = 'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-label font-semibold';

/**
 * Bagian mana yang digambar.
 *
 * `FORM` dan `UJIAN` dipakai jendela tinjauan yang membelah layarnya jadi dua
 * bidang; `SEMUA` dipakai layar yang memang menampilkannya berurutan.
 */
export type BagianJawaban = 'SEMUA' | 'FORM' | 'UJIAN';

export function saringBagian(b: BarisJawaban, bagian: BagianJawaban) {
  // Penomorannya sudah dihitung MENYELURUH di `susunBarisJawaban()`, jadi
  // menyaring di sini tidak menomori ulang apa pun.
  return b.pertanyaan.filter((p) => (bagian === 'SEMUA' ? true : bagian === 'UJIAN' ? p.ujian : !p.ujian));
}

export default function IsiJawabanScreening({
  baris,
  bagian = 'SEMUA',
  pakaiNomor,
  pakaiNama,
}: {
  /** "Pakai nama dari formulir" (26 Oktober 2026) — pola "Pakai nomor ini". */
  pakaiNama?: (nama: string) => void;
  baris: BarisJawaban;
  bagian?: BagianJawaban;
  /**
   * "Pakai nomor ini" (K-K): membuka jendela Ubah data lamaran dengan nomor
   * yang dikoreksi kandidat sudah terisi — jalur Sunting biasa, HRD yang
   * menekan Simpan. Tidak diberikan = hanya lencananya.
   */
  pakaiNomor?: (nomor: string) => void;
}) {
  const b = baris;
  const pertanyaan = saringBagian(b, bagian);
  const adaUjian = b.pertanyaan.some((p) => p.ujian);

  if (bagian === 'UJIAN') {
    return (
      <div className="space-y-3">
        {pertanyaan.length === 0 ? (
          <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-600">
            Kandidat ini <strong>tidak diberi ujian tulis</strong>. Lowongannya memang tidak
            memasang tes teknis di Rincian lowongan saat linknya dibuat.
          </p>
        ) : (
          <KartuJawaban baris={b} pertanyaan={pertanyaan} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PeringatanPosisi baris={b} />
      <KoreksiNomor baris={b} pakaiNomor={pakaiNomor} />
      <KoreksiNama baris={b} pakaiNama={pakaiNama} />
      <KotakSow baris={b} />

      {/* "Benar X dari Y" — hanya bacaan, tidak pernah menggugurkan. */}
      {b.berjawaban && b.pilihanGanda && (
        <p className="text-isi text-zinc-700">
          Pilihan ganda berkunci: <strong>benar {b.pilihanGanda.benar} dari {b.pilihanGanda.dari}</strong>
          <span className="text-meta text-tinta-redup"> · tidak menggugurkan otomatis</span>
        </p>
      )}

      <KeteranganTautan baris={b} tandaiTanpaUjian={bagian === 'FORM' && !adaUjian} />

      {b.alasanTolak && (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
          <strong>Alasan tidak bersedia:</strong> {b.alasanTolak}
        </p>
      )}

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

      <CatatanTinjauan baris={b} />
    </div>
  );
}

/**
 * Nama lengkap di formulir data diri berbeda dari nama di lamaran (26 Oktober
 * 2026) — pola yang sama dengan `KoreksiNomor`. Nama TIDAK diganti otomatis:
 * "Pakai nama dari formulir" membuka Ubah data dengan nama itu terisi, dan HRD
 * yang menekan Simpan.
 */
export function KoreksiNama({
  baris: b,
  pakaiNama,
}: {
  baris: BarisJawaban;
  pakaiNama?: (nama: string) => void;
}) {
  const k = b.koreksiNama;
  if (!k) return null;
  return (
    // Baris biasa tanpa kotak (audit copy batch 2): lencana amber sudah cukup
    // menandai, kotak berwarna disisakan untuk SoW yang ditolak.
    <div className="text-isi text-tinta">
      <p>
        <span className={`${lencana} mr-2 bg-amber-100 text-amber-800`}>nama di formulir berbeda</span>
        Formulir: <strong>{k.nama}</strong>, lamaran: <strong>{k.namaLamaran ?? '(kosong)'}</strong>.
      </p>
      {pakaiNama && (
        <button
          type="button"
          onClick={() => pakaiNama(k.nama)}
          className="mt-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-meta font-semibold text-amber-900 hover:bg-amber-100"
        >
          Pakai nama dari formulir…
        </button>
      )}
    </div>
  );
}

/**
 * Kandidat mengoreksi nomor WhatsApp-nya di formulir data diri (K-K, 24 Oktober
 * 2026). Tidak ada perubahan otomatis: nomor yang dipakai antrean WA tetap
 * nomor lamaran sampai HRD memakainya lewat Ubah data.
 */
export function KoreksiNomor({
  baris: b,
  pakaiNomor,
}: {
  baris: BarisJawaban;
  pakaiNomor?: (nomor: string) => void;
}) {
  const k = b.koreksiTelepon;
  if (!k) return null;
  return (
    // Baris biasa tanpa kotak (audit copy batch 2), pola sama dengan KoreksiNama.
    <div className="text-isi text-tinta">
      <p>
        <span className={`${lencana} mr-2 bg-amber-100 text-amber-800`}>kandidat mengoreksi nomor</span>
        Formulir: <strong>{k.nomor}</strong>, lamaran: <strong>{k.nomorLamaran ?? '(kosong)'}</strong>.
      </p>
      {k.nomorProfil && (
        <p className="mt-1 text-meta text-tinta-redup">
          Nomor di profil psikotes: <strong>{k.nomorProfil}</strong>. Aplikasi tetap memakai nomor ini, walau
          nomor lamaran diubah.
        </p>
      )}
      {pakaiNomor && (
        <button
          type="button"
          onClick={() => pakaiNomor(k.nomor)}
          className="mt-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-meta font-semibold text-amber-900 hover:bg-amber-100"
        >
          Pakai nomor ini…
        </button>
      )}
    </div>
  );
}

/**
 * Pilihan kandidat yang berbeda dari yang tercatat BUKAN kesalahan — itu
 * justru temuan yang perlu diperiksa orang.
 */
export function PeringatanPosisi({ baris: b }: { baris: BarisJawaban }) {
  const bedaPosisi =
    b.diisi.posisi &&
    b.lowonganTerbaca?.posisi &&
    b.diisi.posisi.trim().toLowerCase() !== b.lowonganTerbaca.posisi.trim().toLowerCase();
  const bedaJabatan =
    b.diisi.jabatan &&
    b.lowonganTerbaca?.jabatan &&
    b.diisi.jabatan.trim().toLowerCase() !== b.lowonganTerbaca.jabatan.trim().toLowerCase();
  if (!bedaPosisi && !bedaJabatan) return null;
  return (
    // Teks amber tanpa kotak (audit copy batch 2): KotakSow bisa muncul
    // bersamaan, dan kotak berwarna jendela ini disisakan untuknya.
    <p className="text-meta text-amber-800">
      <strong className="font-semibold">Pilihan kandidat berbeda:</strong>{' '}
      {[
        bedaJabatan && `jenjang tercatat “${b.lowonganTerbaca?.jabatan}”, dipilih “${b.diisi.jabatan}”`,
        bedaPosisi && `posisi tercatat “${b.lowonganTerbaca?.posisi}”, dipilih “${b.diisi.posisi}”`,
      ]
        .filter(Boolean)
        .join(', ')}
      . Periksa mana yang benar.
    </p>
  );
}

/**
 * Kotak SoW — naskah yang BENAR-BENAR dibaca orang ini, beserta tombol yang
 * ditekannya (mockup `LolosCV-TinjauJawaban`).
 *
 * **Amber kalau SoW tidak disetujui** (keputusan HRD bagian 4): keterangan
 * saja, bukan merah — tidak ada yang salah dengan orangnya, dan "Lanjut" tetap
 * tersedia. Hijau kalau disetujui. Naskahnya tertutup secara bawaan (`<details>`):
 * yang dikerjakan di jendela ini hampir selalu membaca jawabannya, sedangkan
 * naskahnya sama untuk semua pelamar satu lowongan.
 *
 * Tulisan tombolnya dari naskah yang dibekukan saat tautan diterbitkan
 * (`labelSetuju`/`labelTolak`), bukan kalimat karangan layar ini.
 */
export function KotakSow({ baris: b, tanpaNaskahTampil = false }: { baris: BarisJawaban; tanpaNaskahTampil?: boolean }) {
  if (!b.naskah) {
    // Tautan tanpa SoW SAH sejak 28 Agustus 2026. Di kolom kiri jendela
    // tinjauan ia tetap disebut, supaya "tidak ada" tidak terbaca sebagai
    // "belum termuat".
    return tanpaNaskahTampil ? (
      <div className={KELAS_KARTU_ISI}>
        <span className={labelBagian}>SoW</span>
        <p className="text-isi text-zinc-600">Tidak ada — lowongan ini tanpa SoW.</p>
      </div>
    ) : null;
  }
  const n = b.naskah;
  const versi = n.versi !== null ? ` v${n.versi}` : '';
  const ditolak = b.status === 'TIDAK_BERSEDIA' && b.berjawaban;
  const disetujui = b.status === 'SETUJU';
  if (!ditolak && !disetujui) return null;

  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border px-4 py-3.5 ${
        // Disetujui = kartu putih biasa (audit copy batch 2): persetujuan keadaan
        // biasa, dan hijau bukan penanda penilaian.
        ditolak ? 'border-amber-200 bg-amber-50' : 'border-zinc-200 bg-white'
      }`}
    >
      <span className={`${labelBagian} ${ditolak ? 'text-amber-800' : ''}`}>SoW</span>
      <p className={`text-dasar font-semibold ${ditolak ? 'text-amber-900' : 'text-tinta'}`}>
        {ditolak ? 'Tidak menyetujui SoW' : 'Menyetujui SoW'}
      </p>
      <p className={`text-isi ${ditolak ? 'text-amber-900' : 'text-tinta'}`}>
        Kandidat menekan <strong>“{ditolak ? n.labelTolak : n.labelSetuju}”</strong> pada {n.judul}
        {versi}, {waktuWib(ditolak ? b.ditolakPada : b.dijawabPada)}.
        {ditolak && ' Lanjut tetap bisa dipilih.'}
      </p>
      <details className="text-isi">
        <summary className="cursor-pointer font-medium text-brand-800">Lihat naskah SoW yang dibaca kandidat</summary>
        <div className="mt-2 rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
          <NaskahTampil naskah={n.teks} className="text-isi text-tinta" />
        </div>
      </details>
    </div>
  );
}

/**
 * Ringkasan di kolom kiri (mockup): pilihan ganda · uraian · tautan tugas ·
 * wajib tapi kosong. Dihitung `ringkasJawaban()` dari pertanyaan yang SAMA
 * dengan kartu di kanannya.
 */
export function KartuRingkasan({
  baris: b,
  pertanyaan,
}: {
  baris: BarisJawaban;
  pertanyaan: BarisJawaban['pertanyaan'];
}) {
  const r = ringkasJawaban(pertanyaan, b.jawaban);
  return (
    <div className={KELAS_KARTU_ISI}>
      <span className={labelBagian}>Ringkasan</span>
      <dl className="divide-y divide-zinc-100 text-isi">
        {/* Tes teknis tidak punya kunci maupun skor (K-H) — barisnya tidak digambar. */}
        {b.jenis !== 'UJIAN' && (
          <BarisKv label="Pilihan ganda">
            {b.pilihanGanda ? `${b.pilihanGanda.benar} dari ${b.pilihanGanda.dari} benar` : 'tanpa kunci'}
          </BarisKv>
        )}
        <BarisKv label="Uraian">{r.uraianDijawab} dijawab</BarisKv>
        <BarisKv label="Link tugas">{r.tautanDilampirkan} dilampirkan</BarisKv>
        <BarisKv label="Wajib tapi kosong">
          <span className={r.wajibKosong > 0 ? 'text-amber-700' : undefined}>{r.wajibKosong}</span>
        </BarisKv>
      </dl>
      {b.pilihanGanda && (
        <p className="text-meta text-tinta-redup">Kunci dari HRD. Skor tidak menggugurkan otomatis.</p>
      )}
    </div>
  );
}

/** Isian baku — tulisannya dari `isianBakuUntuk()`, bukan diketik ulang (lima untuk formulir data diri). */
export function KartuIsianBaku({ baris: b }: { baris: BarisJawaban }) {
  return (
    <div className={KELAS_KARTU_ISI}>
      <span className={labelBagian}>Isian baku</span>
      <dl className="divide-y divide-zinc-100 text-isi">
        {isianBakuUntuk(b.jenis === 'FORM' ? 'FORM' : 'PRESCREENING').map((i) => (
          <BarisKv key={i.kunci} label={i.label}>
            {b.diisi[i.kunci as keyof BarisJawaban['diisi']] ?? <span className="text-zinc-400">—</span>}
          </BarisKv>
        ))}
      </dl>
    </div>
  );
}

/** Keterangan tautannya: kapan terbit, dibuka, dijawab. */
export function KeteranganTautan({
  baris: b,
  tandaiTanpaUjian = false,
}: {
  baris: BarisJawaban;
  tandaiTanpaUjian?: boolean;
}) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-isi sm:grid-cols-2">
      <Baris label="Link dibuat">
        {waktuWib(b.dibuatPada)}
        {b.diterbitkanOleh && <span className="text-zinc-400"> · oleh {b.diterbitkanOleh}</span>}
      </Baris>
      <Baris label="Berlaku sampai">{waktuWib(b.berlakuSampai)}</Baris>
      <Baris label="Pertama dibuka">
        {b.pertamaDibuka ? waktuWib(b.pertamaDibuka) : <span className="text-amber-700">belum pernah dibuka</span>}
      </Baris>
      <Baris label={b.ditolakPada ? 'Menyatakan tidak bersedia' : 'Dijawab'}>
        {waktuWib(b.ditolakPada ?? b.dijawabPada)}
      </Baris>
      {b.diisi.telepon && <Baris label="Nomor WhatsApp diisi">{b.diisi.telepon}</Baris>}
      {b.diisi.jabatan && <Baris label="Jenjang dipilih">{b.diisi.jabatan}</Baris>}
      {b.diisi.posisi && <Baris label="Posisi dipilih">{b.diisi.posisi}</Baris>}
      {b.posisiDiketik && <Baris label="Posisi pada lamaran">{b.posisiDiketik}</Baris>}
      {/* Disebut apa adanya. Tautan tanpa naskah SAH sejak 28 Agustus 2026 —
          tapi "orang ini menyetujui apa" tetap ditanyakan, dan jawabannya di
          sini harus "tidak ada", bukan baris yang hilang. */}
      {b.naskah === null && (
        <Baris label="SoW">
          <span className="text-tinta-redup">tidak ada — lowongan ini tanpa SoW</span>
        </Baris>
      )}
      {/* "Tidak diuji" perlu dibaca orang yang memutuskan — baris yang tidak
          ada tidak bisa membedakannya dari "ujiannya belum dibaca". */}
      {tandaiTanpaUjian && (
        <Baris label="Ujian tulis">
          <span className="text-tinta-redup">tidak diberikan</span>
        </Baris>
      )}
    </dl>
  );
}

export function CatatanTinjauan({ baris: b }: { baris: BarisJawaban }) {
  if (!b.tinjauan) return null;
  return (
    <p className="text-meta text-tinta-redup">
      Diputuskan {waktuWib(b.tinjauan.pada)}
      {b.tinjauan.oleh && ` oleh ${b.tinjauan.oleh}`}
      {b.tinjauan.catatan && ` · catatan: ${b.tinjauan.catatan}`}
    </p>
  );
}

/**
 * Deretan kartu jawaban — satu pertanyaan satu kartu, nomor MENYELURUH.
 *
 * Pada soal pilihan (21 Oktober 2026, mockup) SEMUA opsinya digambar: jawaban
 * kandidat disorot hijau kalau benar (atau tanpa kunci) dan merah kalau salah,
 * kunci ditandai "kunci". "Salah" tanpa melihat pilihan lainnya tidak bisa
 * dibantah siapa pun. Tandanya kata, bukan warna saja.
 */
export function KartuJawaban({
  baris: b,
  pertanyaan,
}: {
  baris: BarisJawaban;
  pertanyaan: BarisJawaban['pertanyaan'];
}) {
  return (
    <>
      {pertanyaan.map((p, i) => {
        // Judul bagian ditampilkan sebagai judul, bukan kartu yang jawabannya
        // kosong — kalau jadi kartu, tiap bagian menambah satu "tidak dijawab"
        // yang terbaca seperti kelalaian kandidat.
        // Anggota kelompok berulang digambar sebagai tabel di bawah judulnya.
        if (p.kelompok) return null;
        if (adalahJudul(p.bentuk)) {
          const judul = (
            <h4 key={p.id} className="border-t border-zinc-200 pt-3 text-isi font-semibold text-tinta">
              {p.label}
            </h4>
          );
          if (!p.berulang) return judul;
          return (
            <div key={p.id}>
              {judul}
              <TabelBaris baris={b} judulId={p.id} anggota={b.pertanyaan.filter((q) => q.kelompok === p.id)} />
            </div>
          );
        }

        // Judul form disebut sekali di tiap pergantian form, dibandingkan
        // terhadap daftar yang SUDAH disaring — kalau terhadap yang penuh,
        // kartu pertama di bidang kanan bisa kehilangan judulnya.
        const formBaru = i === 0 || pertanyaan[i - 1].formJudul !== p.formJudul;
        return (
          <div key={p.id}>
            {formBaru && (
              <p className="mb-1.5 mt-1 text-meta font-medium text-tinta-redup">
                {p.peran === 'UJIAN' ? 'Ujian' : p.peran === 'PRESCREENING' ? 'Prescreening' : 'Form'}:{' '}
                {p.formJudul}
                {p.formVersi !== null && ` · v${p.formVersi}`}
              </p>
            )}
            <div className={KELAS_KARTU_ISI}>
              <div className="flex items-baseline gap-2">
                <span className="text-meta text-tinta-redup">{p.nomor}</span>
                <span className="text-isi font-semibold text-tinta">
                  {p.label}
                  {p.wajib && <span className="ml-1 text-meta font-normal text-zinc-400">(wajib)</span>}
                </span>
                <LencanaSoal p={p} />
              </div>
              {/* Bahan soal tes teknis (M1): HRD membaca jawaban sambil bisa
                  membuka bahan yang sama dengan yang dibuka kandidat. */}
              {p.tautanBahan && tautanAman(p.tautanBahan) && (
                <a
                  href={tautanAman(p.tautanBahan) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-1 inline-block text-meta text-brand-600 hover:text-brand-750"
                >
                  Bahan soal ↗
                </a>
              )}
              <IsiJawaban baris={b} p={p} />
            </div>
          </div>
        );
      })}
    </>
  );
}

/**
 * Kelompok berulang (K-J) — satu baris kandidat = satu baris tabel, satu
 * kolom per pertanyaan. Nilai dirapikan `tampilkanNilai()` yang sama.
 */
function TabelBaris({
  baris: b,
  judulId,
  anggota,
}: {
  baris: BarisJawaban;
  judulId: string;
  anggota: BarisJawaban['pertanyaan'];
}) {
  const isi = bacaBarisKelompok(b.jawaban, judulId);
  if (!isi || isi.length === 0) {
    return <Kosong wajib={anggota.some((q) => q.wajib)} />;
  }
  return (
    <div className="mt-2 overflow-x-auto rounded-xl border border-zinc-200 bg-white">
      <table className="min-w-full text-isi">
        <thead className="bg-zinc-50 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
          <tr>
            <th className="px-3 py-2">#</th>
            {anggota.map((q) => (
              <th key={q.id} className="px-3 py-2">
                {q.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {isi.map((r, i) => (
            <tr key={i}>
              <td className="px-3 py-2 tabular-nums text-tinta-redup">{i + 1}</td>
              {anggota.map((q) => {
                const v = r.get(q.id);
                return (
                  <td key={q.id} className="whitespace-pre-wrap px-3 py-2 text-tinta">
                    {v === undefined || v.trim() === '' ? (
                      <span className="text-zinc-400">—</span>
                    ) : (
                      tampilkanNilai(q.bentuk, v)
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LencanaSoal({ p }: { p: BarisJawaban['pertanyaan'][number] }) {
  const kelas = `${lencana} ml-auto`;
  if (p.benar === true) return <span className={`${kelas} bg-brand-100 text-brand-800`}>benar</span>;
  if (p.benar === false) return <span className={`${kelas} bg-rose-100 text-rose-700`}>salah</span>;
  if (p.bentuk === 'TEKS_PANJANG' || p.bentuk === 'TEKS_SINGKAT') {
    return <span className={`${kelas} bg-zinc-100 text-zinc-600`}>uraian</span>;
  }
  if (p.bentuk === 'TAUTAN') return <span className={`${kelas} bg-zinc-100 text-zinc-600`}>link</span>;
  return null;
}

function Kosong({ wajib }: { wajib: boolean }) {
  // Yang tidak wajib lalu dilewati bukan kekeliruan; yang wajib tapi kosong
  // berarti ada yang salah, dan bedanya harus terlihat.
  return (
    <p className={`text-isi italic ${wajib ? 'text-amber-700' : 'text-zinc-400'}`}>
      {wajib ? 'wajib, tapi kosong' : 'tidak dijawab'}
    </p>
  );
}

function IsiJawaban({ baris: b, p }: { baris: BarisJawaban; p: BarisJawaban['pertanyaan'][number] }) {
  const pilihanSoal =
    p.bentuk === 'PILIHAN_SATU' || p.bentuk === 'PILIHAN_BANYAK' || p.bentuk === 'YA_TIDAK'
      ? pilihanKunci({ bentuk: p.bentuk, pilihan: p.pilihan })
      : [];

  if (pilihanSoal.length > 0) {
    const dipilih = bacaPilihanJawaban(b.jawaban, p.id);
    const terpilih = new Set(dipilih ?? []);
    const kunci = new Set(p.kunci);
    const tulisan = (o: string) => (p.bentuk === 'YA_TIDAK' ? (o === 'YA' ? 'Ya' : o === 'TIDAK' ? 'Tidak' : o) : o);
    // Jawaban yang bukan salah satu pilihan (baris lama, atau pilihannya
    // diganti sesudah tautan terbit) tetap ditampilkan apa adanya.
    const asing = (dipilih ?? []).filter((x) => !pilihanSoal.includes(x));
    return (
      <div className="flex flex-col gap-0.5">
        {pilihanSoal.map((o, k) => {
          const pilih = terpilih.has(o);
          const isKunci = kunci.has(o);
          const salah = pilih && kunci.size > 0 && !isKunci;
          const kelas = pilih
            ? salah
              ? 'bg-rose-100 font-semibold text-rose-700'
              : 'bg-brand-100 font-semibold text-brand-800'
            : isKunci
              ? 'font-semibold text-brand-800'
              : 'text-tinta';
          const keterangan = [pilih && 'jawaban kandidat', isKunci && 'kunci'].filter(Boolean).join(' · ');
          return (
            <div key={o} className={`rounded-lg px-2 py-1.5 text-isi ${kelas}`}>
              {String.fromCharCode(65 + k)}. {tulisan(o)}
              {keterangan && ` · ${keterangan}`}
            </div>
          );
        })}
        {asing.map((x) => (
          <div key={x} className="rounded-lg bg-zinc-50 px-2 py-1.5 text-isi text-tinta">
            {x} <span className="text-meta text-tinta-redup">· jawaban kandidat, bukan salah satu pilihan</span>
          </div>
        ))}
        {dipilih === null && <Kosong wajib={p.wajib} />}
      </div>
    );
  }

  const nilai = bacaNilaiJawaban(b.jawaban, p.id);
  if (nilai === null || nilai.trim() === '') return <Kosong wajib={p.wajib} />;

  if (p.bentuk === 'TAUTAN') {
    const aman = tautanAman(nilai);
    return aman ? (
      <>
        <a
          href={aman}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-isi text-brand-600 hover:text-brand-750"
        >
          {nilai}
        </a>
        <p className="text-meta text-tinta-redup">
          Dibuka di tab baru. Berkasnya tidak disimpan di aplikasi.
        </p>
      </>
    ) : (
      <p className="break-all text-isi text-tinta">{nilai}</p>
    );
  }

  return <p className="whitespace-pre-wrap text-isi text-tinta">{tampilkanNilai(p.bentuk, nilai)}</p>;
}

/**
 * Nilai jawaban sebagaimana dibaca HRD. Rupiah dirapikan; nilai yang **tidak
 * terbaca ditampilkan apa adanya** — baris yang tersimpan sebelum bentuknya
 * berubah adalah hal yang perlu dilihat HRD, bukan dirapikan dari layarnya.
 */
function tampilkanNilai(bentuk: BarisJawaban['pertanyaan'][number]['bentuk'], nilai: string) {
  if (bentuk === 'RUPIAH') {
    const angka = bacaRupiah(nilai);
    return angka === null ? nilai : tulisRupiah(angka);
  }
  if (bentuk === 'RENTANG_RUPIAH') {
    const rentang = bacaRentangRupiah(nilai);
    return rentang === null ? nilai : `${tulisRupiah(rentang.dari)} – ${tulisRupiah(rentang.sampai)}`;
  }
  if (bentuk === 'YA_TIDAK') return nilai === 'YA' ? 'Ya' : nilai === 'TIDAK' ? 'Tidak' : nilai;
  // "2024-03" → "Maret 2024"; yang tidak terbaca tampil apa adanya.
  if (bentuk === 'BULAN_TAHUN') return tulisBulanTahun(nilai);
  // Pernyataan wajib-centang (26 Nov 2026).
  if (bentuk === 'PERSETUJUAN') return nilai === 'SETUJU' ? '✓ disetujui' : nilai;
  return nilai;
}

function BarisKv({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1.5">
      <dt className="shrink-0">{label}</dt>
      {/* Alamat email panjang tanpa spasi tidak boleh keluar dari kotak
          (20 November 2026): `min-w-0` mengizinkan sel menyempit, dan
          `overflow-wrap:anywhere` memotongnya di mana saja bila perlu. */}
      <dd className="min-w-0 text-right font-semibold text-tinta [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-meta font-medium text-tinta-redup">{label}</dt>
      <dd className="text-tinta">{children}</dd>
    </div>
  );
}
