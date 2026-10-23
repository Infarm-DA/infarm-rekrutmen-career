'use client';

import { useMemo, useState } from 'react';
import {
  adalahJudul,
  bacaRupiah,
  bacaTautan,
  butuhPilihan,
  NAMA_BULAN,
  nomorPertanyaan,
  periksaIsianKandidat,
  TAHUN_BULAN_TAHUN,
  tulisRentangRupiah,
  tulisRupiah,
  type BentukJawaban,
  type IsianKandidat,
  type MasalahIsian,
  type NilaiJawaban,
  type PilihanLowongan,
  TANPA_NASKAH,
} from '@/lib/screening';
import { NaskahTampil } from '@/app/_ui/NaskahTampil';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { KELAS_ISIAN } from '@/app/hrd/_ui/Isian';

/**
 * Form screening sebagaimana dilihat kandidat.
 *
 * Rangkanya sengaja seperti komponen `Pratinjau` di halaman HRD — HRD menyusun
 * naskahnya di sana dan harus bisa memperkirakan hasilnya. Keduanya TIDAK
 * disatukan jadi satu komponen: perubahan kecil pada tampilan HRD akan langsung
 * merembet ke halaman yang dibaca orang luar, dan itu bukan jenis kejutan yang
 * pantas ditanggung orang yang sedang dinilai.
 *
 * Pemeriksaan isian dijalankan lewat `periksaIsianKandidat()` — fungsi yang sama
 * yang dipakai server. Kalau layar memakai aturannya sendiri, dua aturan itu
 * pasti menyimpang, dan penyimpangannya muncul sebagai "sudah saya isi kok
 * ditolak" dari orang yang tidak bisa memperbaiki apa pun.
 */

export type Pertanyaan = {
  id: string;
  label: string;
  bentuk: BentukJawaban;
  hint: string | null;
  pilihan: string[];
  wajib: boolean;
  /** Tautan bahan soal tes teknis (M1). */
  tautanBahan?: string | null;
};

/** Satu bagian pertanyaan. Satu tautan bisa memuat beberapa. */
export type FormBagian = {
  judul: string;
  versi: number | null;
  /**
   * Bagian ini UJIAN TULIS, bukan pertanyaan screening.
   *
   * Hanya mengubah kepala bagiannya. Kotak isian, penomoran, dan pemeriksaannya
   * persis sama — dan memang harus sama: ujian dikirim lewat tautan yang sama,
   * disimpan di tempat yang sama, dan diperiksa aturan yang sama.
   */
  ujian: boolean;
  /** Petunjuk pengerjaan tes teknis (M1) — tampil sebelum soal. */
  petunjuk?: string | null;
  pertanyaan: Pertanyaan[];
};

type Props = {
  token: string;
  /**
   * Naskah ketentuan. **Null kalau lowongannya tidak memakainya**
   * (28 Agustus 2026) — halamannya tetap tampil dan tetap bisa dikirim, yang
   * hilang cuma bagian perjanjiannya beserta tulisan tombol yang berasal
   * darinya.
   */
  naskah: {
    judul: string;
    versi: number | null;
    isi: string;
    labelSetuju: string;
    labelTolak: string;
  } | null;
  forms: FormBagian[];
  isianBaku: { kunci: string; label: string }[];
  pilihan: PilihanLowongan;
  awal: { nama: string; email: string; jabatan: string; posisi: string };
  berlakuSampai: string;
};

const kotak =
  `${KELAS_ISIAN} mt-1 w-full text-dasar`;

export default function FormScreeningKandidat({
  token,
  naskah,
  forms,
  isianBaku,
  pilihan,
  awal,
  berlakuSampai,
}: Props) {
  const [nama, setNama] = useState(awal.nama);
  const [email, setEmail] = useState(awal.email);
  const [jabatan, setJabatan] = useState(awal.jabatan);
  const [posisi, setPosisi] = useState(awal.posisi);
  const [jawaban, setJawaban] = useState<Record<string, NilaiJawaban>>({});

  const [masalah, setMasalah] = useState<MasalahIsian[]>([]);
  const [kabar, setKabar] = useState<string | null>(null);
  const [selesai, setSelesai] = useState<string | null>(null);
  const [menolak, setMenolak] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  /**
   * Seluruh pertanyaan dari semua form, dalam satu urutan.
   *
   * Nomor yang dipakai memeriksa isian dihitung MENYELURUH, bukan per form —
   * kalau per form, "pertanyaan 2 belum dijawab" bisa menunjuk tiga kotak
   * berbeda di satu halaman, dan yang membacanya tidak punya cara mengetahui
   * yang mana. Nomor global itulah yang dipakai `nomorAwal` di bawah.
   */
  const semuaPertanyaan = useMemo(() => forms.flatMap((f) => f.pertanyaan), [forms]);

  /**
   * Nomor tiap pertanyaan, dihitung MENYELURUH dan lewat fungsi yang sama yang
   * dipakai server. Judul bagian dilewati.
   *
   * Sebelumnya layar ini menghitungnya sendiri (`nomorAwal + i + 1`). Selama
   * belum ada judul bagian hasilnya kebetulan sama; begitu ada, penghitungan
   * sendiri menggeser seluruh nomor sesudahnya — dan pesan "pertanyaan 12
   * belum dijawab" menempel pada kotak yang salah, tanpa satu error pun.
   */
  const nomorPer = useMemo(() => {
    const nomor = nomorPertanyaan(semuaPertanyaan);
    return new Map(semuaPertanyaan.map((p, i) => [p.id, nomor[i]]));
  }, [semuaPertanyaan]);

  const isian: IsianKandidat = useMemo(
    () => ({
      nama,
      email,
      jabatan,
      posisi,
      jawaban: semuaPertanyaan.map((p) => ({ questionId: p.id, nilai: jawaban[p.id] ?? null })),
    }),
    [nama, email, jabatan, posisi, jawaban, semuaPertanyaan],
  );

  const labelBaku = (kunci: string, bawaan: string) =>
    isianBaku.find((i) => i.kunci === kunci)?.label ?? bawaan;

  const pesanUntuk = (kunci: string | null, nomor: number | null) =>
    masalah.find((m) => m.kunci === kunci && m.nomor === nomor)?.pesan ?? null;

  /**
   * Isian diperiksa SEBELUM pilihan apa pun atas SoW dikirim — termasuk "tidak
   * bersedia" (20 Oktober 2026, keputusan HRD): kandidat mengisi semua
   * jawaban dulu, baru memilih di akhir, dan jawabannya tersimpan di kedua
   * pilihan. Pemeriksanya sama dengan server.
   */
  function periksaDulu(): boolean {
    const temuan = periksaIsianKandidat(
      semuaPertanyaan.map((p) => ({
        id: p.id,
        label: p.label,
        bentuk: p.bentuk,
        pilihan: p.pilihan,
        wajib: p.wajib,
      })),
      isian,
      pilihan,
    );

    setMasalah(temuan);
    if (temuan.length > 0) {
      setKabar('Ada isian yang belum benar. Periksa keterangan merah di atas.');
      return false;
    }
    return true;
  }

  async function kirim() {
    // Centangan "saya menyetujui perjanjian di atas" DIBUANG (20 Oktober 2026):
    // SoW sekarang dibaca di AKHIR halaman, dan tombol yang ditekan di bawahnya
    // — setuju atau tidak bersedia — itulah pilihannya. Centangan di samping
    // tombol "setuju" cuma meminta orang menyatakan hal yang sama dua kali.
    if (!periksaDulu()) return;

    setSibuk(true);
    setKabar(null);
    try {
      const res = await fetch(`/api/screening/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aksi: 'SETUJU', ...isian }),
      });
      const out = await res.json().catch(() => null);
      if (!res.ok) {
        setMasalah(out?.masalah ?? []);
        setKabar(out?.message ?? 'Pengiriman gagal. Coba lagi.');
        return;
      }
      setSelesai(out?.pesanSelesai ?? 'Terima kasih. Jawaban Anda sudah kami terima.');
    } catch {
      // Jaringan yang putus di tengah kiriman: yang dilarang adalah membiarkan
      // orang mengira jawabannya masuk padahal tidak.
      setKabar('Sambungan terputus. Jawaban Anda belum terkirim — coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  async function tolak() {
    // Ber-SoW: jawaban ikut terkirim, jadi diperiksa dulu seperti persetujuan.
    // Tanpa SoW perilakunya tetap seperti dulu — berhenti, tanpa jawaban.
    if (naskah && !periksaDulu()) {
      setMenolak(false);
      return;
    }
    setSibuk(true);
    setKabar(null);
    try {
      const res = await fetch(`/api/screening/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          naskah
            ? { aksi: 'TOLAK', alasan: alasan.trim() || null, isian }
            : { aksi: 'TOLAK', alasan: alasan.trim() || null },
        ),
      });
      const out = await res.json().catch(() => null);
      if (!res.ok) {
        setMasalah(out?.masalah ?? []);
        setKabar(out?.message ?? 'Tindakan gagal. Coba lagi.');
        return;
      }
      // Ber-SoW: keputusannya tetap di tim rekrutmen, jadi kalimatnya tidak
      // boleh menyatakan lamarannya ditutup.
      setSelesai(
        naskah
          ? 'Terima kasih. Jawaban Anda sudah kami terima, beserta pilihan Anda atas SoW. Tim rekrutmen akan meninjaunya.'
          : 'Terima kasih sudah memberi tahu kami. Lamaran Anda kami tutup untuk lowongan ini.',
      );
    } catch {
      setKabar('Sambungan terputus. Coba lagi.');
    } finally {
      setSibuk(false);
    }
  }

  if (selesai) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
        <div className="w-full rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu">
          <h1 className="mb-2 text-judul-modal font-bold text-tinta">Terkirim</h1>
          <p className="text-zinc-600">{selesai}</p>
          <p className="mt-4 text-dasar text-tinta-redup">
            Halaman ini sudah tidak perlu dibuka lagi. Jawaban yang sudah dikirim tidak bisa diubah
            dari sini — hubungi tim rekrutmen kalau ada yang perlu dikoreksi.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-2xl p-4 sm:p-6">
      <div className="space-y-5 rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu sm:p-6">
        <div>
          {/* Judul halaman tidak lagi judul naskahnya (20 Oktober 2026): SoW
              pindah ke akhir halaman, dan judulnya menjadi kepala bagian itu. */}
          <h1 className="text-judul-modal font-bold text-tinta">{TANPA_NASKAH.judul}</h1>
          <p className="mt-1 text-dasar text-tinta-redup">
            Isi paling lambat <strong>{berlakuSampai}</strong>. Sesudah itu tautan ini tidak bisa
            dibuka lagi.
          </p>
        </div>

        {/* Empat isian baku. Terisi dari lamaran, boleh dikoreksi. */}
        <section className="space-y-4">
          <h2 className="text-label font-semibold uppercase tracking-label text-soil">
            Data Anda
          </h2>

          <Baris label={labelBaku('nama', 'Nama lengkap')} wajib salah={pesanUntuk('nama', null)}>
            <input
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className={kotak}
              autoComplete="name"
            />
          </Baris>

          <Baris
            label={labelBaku('email', 'Alamat email')}
            wajib
            salah={pesanUntuk('email', null)}
            keterangan="Link tes akan dikirim ke alamat ini. Pastikan benar."
          >
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={kotak}
              inputMode="email"
              autoComplete="email"
            />
          </Baris>

          {pilihan.jabatan.length === 0 && pilihan.posisi.length === 0 ? (
            // Daftar lowongan belum dirinci HRD. Dikatakan apa adanya, bukan
            // ditampilkan sebagai kotak kosong yang tidak bisa dipilih — dan
            // isiannya tidak diwajibkan, karena orang yang membuka halaman ini
            // tidak bisa berbuat apa pun soal itu.
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-dasar text-amber-800">
              Daftar jenjang jabatan dan posisi belum tersedia, jadi kedua isian itu dilewati.
              Posisi yang Anda lamar sudah kami catat dari lamaran Anda.
            </p>
          ) : (
            <>
              {pilihan.jabatan.length > 0 && (
                <Baris
                  label={labelBaku('jabatan', 'Jenjang jabatan yang dilamar')}
                  wajib
                  salah={pesanUntuk('jabatan', null)}
                >
                  <select
                    value={jabatan}
                    onChange={(e) => setJabatan(e.target.value)}
                    className={kotak}
                  >
                    <option value="">— pilih —</option>
                    {pilihan.jabatan.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </Baris>
              )}

              {pilihan.posisi.length > 0 && (
                <Baris
                  label={labelBaku('posisi', 'Posisi yang dilamar')}
                  wajib
                  salah={pesanUntuk('posisi', null)}
                >
                  <select
                    value={posisi}
                    onChange={(e) => setPosisi(e.target.value)}
                    className={kotak}
                  >
                    <option value="">— pilih —</option>
                    {pilihan.posisi.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </Baris>
              )}
            </>
          )}
        </section>

        {/* Satu bagian per form, judulnya dari judul form itu. Dipisah begini,
            bukan disatukan jadi satu daftar panjang, karena pertanyaan
            kompetensi menuntut cara berpikir yang berbeda dari pertanyaan
            kesediaan — dan yang menjawabnya perlu tahu ia sedang di bagian mana. */}
        {forms.map((f, fi) => (
          <IsiBagian
            key={`${f.judul}-${fi}`}
            bagian={f}
            nomorPer={nomorPer}
            jawaban={jawaban}
            ubah={(id, nilai) => setJawaban((lama) => ({ ...lama, [id]: nilai }))}
            pesanUntuk={(nomor) => pesanUntuk(null, nomor)}
          />
        ))}

        {/* SoW (nama baru "naskah ketentuan") — di AKHIR, sesudah seluruh
            jawaban (20 Oktober 2026, keputusan HRD). Kandidat mengisi semua
            jawaban dulu, lalu memilih setuju atau tidak bersedia atas SoW; dan
            jawabannya tersimpan di kedua pilihan.

            Yang tersimpan tetap teks apa adanya, bukan HTML — menerima HTML
            dari kotak isian berarti menerima juga skrip yang ikut tertempel di
            dalamnya. NaskahTampil membaca penanda susunannya (tebal, miring,
            perataan) jadi elemen React satu per satu; tidak ada
            dangerouslySetInnerHTML di jalur ini, dan jangan ditambahkan. */}
        {naskah && (
          <section>
            <h2 className="text-label font-semibold uppercase tracking-label text-soil">SoW</h2>
            <p className="mt-1 text-dasar font-medium text-tinta">{naskah.judul}</p>
            <NaskahTampil
              naskah={naskah.isi}
              className="mt-2 max-h-96 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-dasar leading-relaxed text-zinc-700"
            />
            <p className="mt-1 text-meta text-tinta-redup">
              Bisa dicetak atau disimpan lewat menu cetak peramban Anda.
              {naskah.versi !== null && ` SoW versi ${naskah.versi}.`}
            </p>
            <p className="mt-2 text-dasar text-zinc-600">
              Setelah membaca SoW di atas, pilih salah satu di bawah. Jawaban Anda ikut terkirim
              pada kedua pilihan.
            </p>
          </section>
        )}

        <section className="space-y-3 border-t border-zinc-100 pt-4">
          {kabar && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-dasar text-rose-700">
              {kabar}
            </p>
          )}

          <button
            onClick={kirim}
            disabled={sibuk}
            className={kelasTombol('utama', 'besar', 'w-full text-dasar')}
          >
            {sibuk ? 'Mengirim…' : (naskah?.labelSetuju ?? TANPA_NASKAH.labelSetuju)}
          </button>

          {/* "Tidak bersedia" sengaja berupa tautan teks, bukan tombol sebesar
              yang di atas: keputusannya tidak bisa dibatalkan kandidat, dan beda
              ukuran itu sendiri mengurangi salah tekan di layar sempit.
              Penekanan pertama hanya membuka konfirmasi, tidak mengeksekusi. */}
          {!menolak ? (
            <button
              onClick={() => setMenolak(true)}
              disabled={sibuk}
              className="w-full text-center text-dasar text-tinta-redup underline hover:text-zinc-700 disabled:opacity-50"
            >
              {/* Tulisannya dari naskah yang dibekukan saat tautan diterbitkan,
                  sama seperti tombol setuju. Sebelum 28 Agustus 2026 tombol ini
                  KOSONG — `labelTolak` tersimpan, dibekukan, lalu tidak pernah
                  digambar. Yang tampil cuma garis bawah tanpa tulisan, dan tidak
                  ada error yang muncul; yang menemukannya kandidat. */}
              {naskah?.labelTolak ?? TANPA_NASKAH.labelTolak}
            </button>
          ) : (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-dasar font-medium text-tinta">
                {naskah
                  ? 'Jawaban Anda tetap terkirim, beserta keterangan bahwa Anda tidak bersedia dengan SoW. Setelah ini tautan tidak bisa dibuka lagi. Yakin?'
                  : 'Setelah ini tautan tidak bisa dibuka lagi. Yakin?'}
              </p>
              <p className="mt-1 text-meta text-tinta-redup">
                Kalau ternyata salah tekan, hubungi tim rekrutmen — mereka masih bisa menerbitkan
                tautan baru.
              </p>
              <textarea
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                rows={3}
                placeholder="Alasannya (boleh dikosongkan)"
                className={kotak}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => setMenolak(false)}
                  disabled={sibuk}
                  className={kelasTombol('sekunder', 'sedang')}
                >
                  Batal, saya lanjut mengisi
                </button>
                <button
                  onClick={tolak}
                  disabled={sibuk}
                  className={kelasTombol('utama', 'sedang')}
                >
                  Ya, saya tidak bersedia
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <p className="mx-auto mt-4 max-w-2xl text-center text-meta text-tinta-redup">
        Kalau ada yang tidak jelas, balas saja pesan WhatsApp dari tim rekrutmen Infarm.
      </p>
    </main>
  );
}

/**
 * Satu bagian (satu form) sebagaimana dibaca kandidat — kepala, kotak ujian,
 * petunjuk pengerjaan, lalu soalnya.
 *
 * Diekspor untuk PRATINJAU penyunting dokumen HRD (M1, 23 Okt 2026): yang
 * dipratinjau harus potongan yang SAMA dengan halaman kandidat, bukan
 * gambarannya. Ini tidak membatalkan catatan di kepala berkas ("layar HRD dan
 * halaman kandidat bukan satu komponen") — yang dibagi cuma isi bagiannya;
 * kotak data baku, SoW, dan tombol kirim tetap milik halaman ini sendiri.
 */
export function IsiBagian({
  bagian: f,
  nomorPer,
  jawaban,
  ubah,
  pesanUntuk,
}: {
  bagian: FormBagian;
  nomorPer: Map<string, number | null>;
  jawaban: Record<string, NilaiJawaban>;
  ubah: (id: string, nilai: NilaiJawaban) => void;
  pesanUntuk: (nomor: number | null) => string | null;
}) {
  if (f.pertanyaan.length === 0 && !(f.ujian && f.petunjuk)) return null;

  return (
    <section className="space-y-4">
      <h2 className="text-label font-semibold uppercase tracking-label text-soil">{f.judul}</h2>

      {/* Disebutkan terang-terangan bahwa ini ujian, dan bahwa jawabannya
          dibaca orang. Tanpa itu, soal uraian di ekor form screening
          terbaca seperti pertanyaan isian biasa — dan yang dijawab
          sekenanya adalah bagian yang justru dinilai. */}
      {f.ujian && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-dasar text-brand-800">
          <strong>Bagian ini ujian tulis.</strong> Jawabannya dibaca langsung oleh tim
          rekrutmen — tulis selengkap yang Anda perlukan. Kalau ada yang meminta tautan
          (portofolio, contoh pekerjaan), pastikan tautannya bisa dibuka orang lain.
        </p>
      )}

      {/* Petunjuk pengerjaan tulisan HRD (M1) — teks apa adanya, baris baru
          dipertahankan, tanpa HTML. */}
      {f.ujian && f.petunjuk && (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-label font-semibold uppercase tracking-label text-soil">
            Petunjuk pengerjaan
          </p>
          <p className="mt-1 whitespace-pre-wrap text-dasar text-zinc-700">{f.petunjuk}</p>
        </div>
      )}

      {f.pertanyaan.map((p) =>
        // Judul bagian bukan pertanyaan: tidak ada kotak isian, tidak
        // ada tanda wajib, tidak ada nomor. Ia cuma memecah daftar
        // panjang jadi bagian yang bisa dikerjakan satu per satu.
        adalahJudul(p.bentuk) ? (
          <h3 key={p.id} className="border-t border-zinc-200 pt-4 text-dasar font-bold text-tinta">
            {p.label}
            {p.hint && (
              <span className="mt-0.5 block text-meta font-normal text-tinta-redup">{p.hint}</span>
            )}
          </h3>
        ) : (
          <Baris
            key={p.id}
            label={p.label}
            wajib={p.wajib}
            keterangan={p.hint ?? undefined}
            salah={pesanUntuk(nomorPer.get(p.id) ?? null)}
          >
            <TautanBahan alamat={p.tautanBahan ?? null} />
            <Isian pertanyaan={p} nilai={jawaban[p.id] ?? null} ubah={(nilai) => ubah(p.id, nilai)} />
          </Baris>
        ),
      )}
    </section>
  );
}

/**
 * "Buka bahan soal" — tautan bahan tes teknis (M1). Dibaca ulang lewat
 * `bacaTautan()` saat digambar: hanya http/https yang jadi tautan, walau
 * penyimpannya sudah menolak yang lain. Tab baru, tanpa perujuk.
 */
function TautanBahan({ alamat }: { alamat: string | null }) {
  const url = alamat ? bacaTautan(alamat) : null;
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-1 inline-block text-dasar font-medium text-brand-700 underline hover:text-brand-750"
    >
      Buka bahan soal ↗
    </a>
  );
}

function Baris({
  label,
  wajib,
  keterangan,
  salah,
  children,
}: {
  label: string;
  wajib?: boolean;
  keterangan?: string;
  salah?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="text-dasar font-medium text-zinc-700">
        {label}
        {wajib && <span className="ml-1 text-rose-500">*</span>}
      </span>
      {keterangan && <span className="block text-meta text-tinta-redup">{keterangan}</span>}
      {children}
      {salah && <span className="mt-1 block text-meta text-rose-600">{salah}</span>}
    </div>
  );
}

/** Satu kotak isian, bentuknya menurut `bentuk` pertanyaannya. */
function Isian({
  pertanyaan,
  nilai,
  ubah,
}: {
  pertanyaan: Pertanyaan;
  nilai: NilaiJawaban;
  ubah: (nilai: NilaiJawaban) => void;
}) {
  const teks = typeof nilai === 'string' ? nilai : '';

  if (butuhPilihan(pertanyaan.bentuk)) {
    const banyak = pertanyaan.bentuk === 'PILIHAN_BANYAK';
    const terpilih = Array.isArray(nilai) ? nilai : [];

    return (
      <div className="mt-1 space-y-1.5">
        {pertanyaan.pilihan.map((x) => (
          <label key={x} className="flex items-center gap-2 text-dasar text-zinc-700">
            <input
              type={banyak ? 'checkbox' : 'radio'}
              name={pertanyaan.id}
              checked={banyak ? terpilih.includes(x) : teks === x}
              onChange={(e) => {
                if (!banyak) {
                  ubah(x);
                  return;
                }
                ubah(
                  e.target.checked ? [...terpilih, x] : terpilih.filter((y) => y !== x),
                );
              }}
              className="h-4 w-4"
            />
            {x}
          </label>
        ))}
      </div>
    );
  }

  switch (pertanyaan.bentuk) {
    case 'TEKS_PANJANG':
      return (
        <textarea value={teks} onChange={(e) => ubah(e.target.value)} rows={4} className={kotak} />
      );
    case 'YA_TIDAK':
      return (
        <div className="mt-1 flex gap-2">
          {(['YA', 'TIDAK'] as const).map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => ubah(x)}
              className={`rounded-lg border px-4 py-2 text-dasar ${
                teks === x
                  ? 'border-brand-600 bg-brand-50 font-semibold text-brand-800'
                  : 'border-zinc-300 text-zinc-600'
              }`}
            >
              {x === 'YA' ? 'Ya' : 'Tidak'}
            </button>
          ))}
        </div>
      );
    case 'TANGGAL':
      return (
        <input
          type="date"
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          className={kotak}
        />
      );
    case 'ANGKA':
      // Sengaja bukan type="number": pemisah ribuan yang biasa ditulis orang
      // ("8.500.000") ditolak kotak angka peramban tanpa keterangan apa pun, dan
      // yang tampak rusak justru formnya. Pemeriksaan angkanya di
      // periksaIsianKandidat(), yang memaklumi pemisah ribuan.
      return (
        <input
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          inputMode="numeric"
          className={kotak}
        />
      );
    case 'EMAIL':
      return (
        <input
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          inputMode="email"
          autoComplete="email"
          className={kotak}
        />
      );
    case 'TELEPON':
      return (
        <input
          value={teks}
          onChange={(e) => ubah(e.target.value)}
          inputMode="tel"
          autoComplete="tel"
          placeholder="08…"
          className={kotak}
        />
      );
    case 'BULAN_TAHUN':
      return <IsianBulanTahun nilai={teks} ubah={ubah} />;
    case 'RUPIAH':
      return <IsianRupiah nilai={teks} ubah={ubah} />;
    case 'RENTANG_RUPIAH':
      return <IsianRentangRupiah nilai={teks} ubah={ubah} />;
    default:
      return <input value={teks} onChange={(e) => ubah(e.target.value)} className={kotak} />;
  }
}

/**
 * Bulan & tahun (M1) — dua kotak pilihan, disimpan `"YYYY-MM"`.
 *
 * Sengaja bukan `type="month"`: sebagian peramban (Safari & Firefox desktop)
 * menggambarnya sebagai kotak teks polos tanpa petunjuk bentuk apa pun.
 * Selagi baru satu yang dipilih, yang tersimpan separuh ("2024-" / "-03") —
 * `periksaIsianKandidat()` yang menolaknya, satu tempat, alasan yang sama
 * dengan rentang rupiah.
 */
function IsianBulanTahun({ nilai, ubah }: { nilai: string; ubah: (n: NilaiJawaban) => void }) {
  const [tahun = '', bulan = ''] = nilai.split('-');
  const sekarang = new Date().getFullYear();
  const daftarTahun: number[] = [];
  for (let t = Math.min(sekarang + 5, TAHUN_BULAN_TAHUN.sampai); t >= TAHUN_BULAN_TAHUN.dari; t--) daftarTahun.push(t);
  const tulis = (t: string, b: string) => ubah(t === '' && b === '' ? '' : `${t}-${b}`);

  return (
    <div className="mt-1 grid grid-cols-2 gap-2">
      <select
        value={bulan}
        onChange={(e) => tulis(tahun, e.target.value)}
        aria-label="Bulan"
        className={`${kotak} mt-0`}
      >
        <option value="">Bulan</option>
        {NAMA_BULAN.map((n, i) => (
          <option key={n} value={String(i + 1).padStart(2, '0')}>
            {n}
          </option>
        ))}
      </select>
      <select
        value={tahun}
        onChange={(e) => tulis(e.target.value, bulan)}
        aria-label="Tahun"
        className={`${kotak} mt-0`}
      >
        <option value="">Tahun</option>
        {daftarTahun.map((t) => (
          <option key={t} value={String(t)}>
            {t}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Satu kotak rupiah.
 *
 * Yang DISIMPAN angka bulat tanpa pemisah; yang ditampilkan di bawah kotak
 * bentuk rupiahnya. Sengaja tidak merapikan isi kotaknya sambil diketik:
 * menyisipkan titik di tengah ketikan memindahkan kursor, dan orang yang
 * sedang membetulkan satu angka di tengah malah menghapus angka lain.
 */
function IsianRupiah({ nilai, ubah }: { nilai: string; ubah: (n: NilaiJawaban) => void }) {
  const angka = bacaRupiah(nilai);
  return (
    <div>
      <div className="mt-1 flex items-center gap-2">
        <span className="text-dasar text-tinta-redup">Rp</span>
        <input
          value={nilai}
          onChange={(e) => ubah(e.target.value)}
          inputMode="numeric"
          placeholder="15000000"
          className={`${kotak} mt-0`}
        />
      </div>
      {nilai.trim() !== '' && (
        <span className={`mt-1 block text-meta ${angka === null ? 'text-rose-600' : 'text-tinta-redup'}`}>
          {angka === null ? 'Belum terbaca sebagai angka rupiah.' : tulisRupiah(angka)}
        </span>
      )}
    </div>
  );
}

/**
 * Dua kotak rupiah, "dari" dan "sampai", disimpan sebagai satu nilai.
 *
 * Sengaja bukan dua pertanyaan terpisah: batas bawah tanpa batas atasnya bukan
 * jawaban yang bisa dibaca, dan dua pertanyaan bisa dijawab separuh lalu
 * separuhnya lagi tidak pernah ketahuan hilang.
 */
function IsianRentangRupiah({ nilai, ubah }: { nilai: string; ubah: (n: NilaiJawaban) => void }) {
  const [dariTeks, sampaiTeks] = nilai.includes('-') ? nilai.split('-') : [nilai, ''];
  const dari = bacaRupiah(dariTeks ?? '');
  const sampai = bacaRupiah(sampaiTeks ?? '');

  // Disimpan apa adanya walau salah satunya belum terbaca — yang menolaknya
  // periksaIsianKandidat(), satu tempat. Kalau kotak ini menolak sendiri,
  // ketikan yang belum selesai ("800") hilang di tengah jalan.
  const tulis = (kiri: string, kanan: string) =>
    ubah(kiri.trim() === '' && kanan.trim() === '' ? '' : `${kiri.trim()}-${kanan.trim()}`);

  return (
    <div>
      <div className="mt-1 grid gap-2 sm:grid-cols-[1fr,auto,1fr] sm:items-center">
        <input
          value={dariTeks ?? ''}
          onChange={(e) => tulis(e.target.value, sampaiTeks ?? '')}
          inputMode="numeric"
          placeholder="dari — mis. 8000000"
          aria-label="Dari"
          className={`${kotak} mt-0`}
        />
        <span className="text-center text-dasar text-tinta-redup">sampai</span>
        <input
          value={sampaiTeks ?? ''}
          onChange={(e) => tulis(dariTeks ?? '', e.target.value)}
          inputMode="numeric"
          placeholder="sampai — mis. 12000000"
          aria-label="Sampai"
          className={`${kotak} mt-0`}
        />
      </div>
      {dari !== null && sampai !== null && (
        <span
          className={`mt-1 block text-meta ${dari > sampai ? 'text-rose-600' : 'text-tinta-redup'}`}
        >
          {dari > sampai
            ? 'Angka “dari” lebih besar daripada “sampai”.'
            : `${tulisRupiah(dari)} – ${tulisRupiah(sampai)}`}
        </span>
      )}
    </div>
  );
}
