'use client';

import { useMemo, useState } from 'react';
import {
  TANPA_NASKAH,
  kelompokBerulang,
  langkahForm,
  periksaIsianKandidat,
  rapikanIsianKandidat,
  type IsianKandidat,
  type MasalahIsian,
  type NilaiJawaban,
  type PeranForm,
} from '@/lib/screening';
import { susunBarisJawaban, type BarisMentah } from '@/lib/screening-tampil';
import { BATAS_FORMULIR_LENGKAP, JUDUL_FORMULIR_LENGKAP } from '@/lib/profil-kandidat';
import { IsiBagian, type FormBagian, type Pertanyaan } from '@/app/s/[token]/FormScreeningKandidat';
import FormDataDiri from '@/app/s/[token]/FormDataDiri';
import TampilanDataDiri from '@/app/hrd/_ui/TampilanDataDiri';
import { bersihkanTersembunyi } from '@/lib/syarat-tampil';
import { KartuIsianBaku, KartuJawaban } from '../../../_ui/IsiJawabanScreening';
import { KELAS_ISIAN } from '../../../_ui/Isian';
import Modal from '../../../_ui/Modal';
import { useBatasWaktu } from '../../../_ui/BatasWaktuKonteks';
import { SaklarSegmen } from '../../../_ui/SaklarSegmen';
import { kelasTombol } from '../../../_ui/Tombol';

/**
 * "Coba isi seperti kandidat" (28 Oktober 2026, mockup
 * `docs/mockup/pratinjau-formulir/`) — simulasi formulir di penyunting dokumen,
 * di pop-up, tanpa halaman baru.
 *
 * **Tidak ada yang tersimpan atau dikirim**: tidak ada tautan, tidak ada
 * panggilan API, semuanya dari draf yang sedang disunting (pertanyaan yang
 * belum disimpan ikut dicoba). Sengaja BUKAN `FormScreeningKandidat` utuh:
 * halaman itu menyimpan sementara ke server dan mengirim ke route kandidat, dan
 * cabang "mode pratinjau" di halaman pelamar sungguhan adalah cabang yang
 * suatu hari terbawa ke kandidat asli.
 *
 * Yang DIBAGI dengan halaman kandidat — dan harus tetap dibagi:
 *  - isi tiap bagian: `IsiBagian`;
 *  - pemotong langkah formulir data diri: `langkahForm()`;
 *  - pemeriksa isian: `periksaIsianKandidat()` (sama dengan server);
 * dan dengan layar HRD: ringkasan sesudah "Kirim" disusun `susunBarisJawaban()`
 * lalu digambar `KartuIsianBaku`/`KartuJawaban` — persis jendela Tinjau.
 *
 * Yang DITIRU (ikut disesuaikan kalau halaman kandidat berubah): kepala
 * halaman, isian baku langkah pertama, dan tombol Kembali/Lanjut/Kirim.
 * Jenjang & posisi tidak bisa dipilih di sini — daftarnya milik lowongan, dan
 * pemeriksanya memang melewatinya kalau daftarnya kosong.
 */

type PertanyaanCoba = Pertanyaan & { kunci: string[] };

const kotak = `${KELAS_ISIAN} mt-1 w-full text-dasar`;
const TANPA_PILIHAN = { jabatan: [], posisi: [] };

export default function CobaIsiKandidat({
  judul,
  versi,
  peran,
  pertanyaan,
  nomorPer,
  isianBaku,
  tutup,
}: {
  judul: string;
  /** Sebutan draf yang dicoba, mis. "draf belum disimpan". */
  versi: string;
  peran: PeranForm;
  pertanyaan: PertanyaanCoba[];
  /** Nomor menyeluruh dari `nomorPertanyaan()` — sama dengan pratinjau samping. */
  nomorPer: Map<string, number | null>;
  isianBaku: { kunci: string; label: string }[];
  tutup: () => void;
}) {
  const dataDiri = peran === 'FORM';
  const [ukuran, setUkuran] = useState<'PONSEL' | 'LAPTOP'>('PONSEL');
  const [nama, setNama] = useState('Kandidat Contoh');
  const [email, setEmail] = useState('kandidat.contoh@contoh.test');
  const [telepon, setTelepon] = useState('081234567890');
  const [jawaban, setJawaban] = useState<Record<string, NilaiJawaban>>({});
  const [baris, setBaris] = useState<Record<string, Record<string, NilaiJawaban>[]>>({});
  const [langkahKe, setLangkahKe] = useState(0);
  const [masalah, setMasalah] = useState<MasalahIsian[]>([]);
  const [kabar, setKabar] = useState<string | null>(null);
  const [terkirim, setTerkirim] = useState<IsianKandidat | null>(null);
  /** Kunci pemasangan ulang FormDataDiri — "Ulangi dari awal" mengosongkan isinya. */
  const [putaran, setPutaran] = useState(0);

  const bagian: FormBagian = {
    judul: judul || '(belum diberi judul)',
    versi: null,
    ujian: peran === 'UJIAN',
    petunjuk: null,
    bernomor: peran !== 'FORM',
    pertanyaan,
  };

  // Langkah — sama dengan halaman kandidat untuk SATU form: formulir data diri
  // dipotong `langkahForm()`, yang lain satu gulungan.
  const langkah = useMemo(() => {
    if (!dataDiri) return [{ judul: null as string | null, dari: 0, sampai: pertanyaan.length }];
    const hasil = langkahForm(pertanyaan).filter((l, i) => i === 0 || l.sampai > l.dari);
    return hasil.length ? hasil : [{ judul: null, dari: 0, sampai: 0 }];
  }, [dataDiri, pertanyaan]);
  const ke = Math.min(langkahKe, langkah.length - 1);
  const terakhir = ke >= langkah.length - 1;
  const bagianLangkah = { ...bagian, pertanyaan: pertanyaan.slice(langkah[ke].dari, langkah[ke].sampai) };

  const kelompok = useMemo(() => kelompokBerulang(pertanyaan), [pertanyaan]);
  const isian: IsianKandidat = useMemo(() => {
    const anggota = new Set([...kelompok.values()].flatMap((k) => k.anggota));
    const datar = pertanyaan
      .filter((p) => !anggota.has(p.id) && !kelompok.has(p.id))
      .map((p) => ({ questionId: p.id, nilai: jawaban[p.id] ?? null }));
    const berbaris = [...kelompok].map(([judulId, k]) => ({
      questionId: judulId,
      nilai: null,
      baris: (baris[judulId] ?? []).map((b) => k.anggota.map((id) => ({ questionId: id, nilai: b[id] ?? null }))),
    }));
    return { nama, email, jabatan: '', posisi: '', ...(dataDiri ? { telepon } : {}), jawaban: [...datar, ...berbaris] };
  }, [nama, email, telepon, jawaban, baris, pertanyaan, kelompok, dataDiri]);

  const terbit = () =>
    pertanyaan.map((p) => ({
      id: p.id,
      label: p.label,
      bentuk: p.bentuk,
      pilihan: p.pilihan,
      wajib: p.wajib,
      berulang: p.berulang ?? false,
      maksBaris: p.maksBaris ?? null,
    }));

  const pesanBaku = (kunci: string) => masalah.find((m) => m.kunci === kunci && m.nomor === null)?.pesan ?? null;
  const labelBaku = (kunci: string, bawaan: string) => isianBaku.find((i) => i.kunci === kunci)?.label ?? bawaan;

  /** Pemeriksaan satu langkah — saringan yang sama dengan `periksaLangkah()` halaman kandidat. */
  function periksa(semua: boolean): boolean {
    const nomorLangkah = new Set(
      bagianLangkah.pertanyaan.map((p) => nomorPer.get(p.id) ?? null).filter((n) => n !== null),
    );
    const temuan = periksaIsianKandidat(terbit(), isian, TANPA_PILIHAN, { telepon: dataDiri }).filter((m) =>
      semua ? true : m.kunci !== null ? ke === 0 : m.nomor !== null && nomorLangkah.has(m.nomor),
    );
    setMasalah(temuan);
    setKabar(temuan.length ? (semua ? 'Ada isian yang belum benar. Periksa keterangan merah di atas.' : 'Ada isian yang belum benar di langkah ini.') : null);
    return temuan.length === 0;
  }

  function pindah(tujuan: number) {
    if (tujuan > ke && !periksa(false)) return;
    if (tujuan < ke) {
      setMasalah([]);
      setKabar(null);
    }
    setLangkahKe(tujuan);
  }

  function kirim() {
    if (!periksa(true)) return;
    setTerkirim(rapikanIsianKandidat(isian));
  }

  function ulang() {
    setNama('Kandidat Contoh');
    setEmail('kandidat.contoh@contoh.test');
    setTelepon('081234567890');
    setJawaban({});
    setBaris({});
    setLangkahKe(0);
    setMasalah([]);
    setKabar(null);
    setTerkirim(null);
    setPutaran((n) => n + 1);
  }

  return (
    <Modal
      tutup={tutup}
      lebar="hasil"
      tinggiTetap
      judul="Coba isi seperti kandidat"
      keterangan={
        <>
          {judul || '(belum diberi judul)'} · {versi} · <strong>tidak ada yang tersimpan atau dikirim</strong>
        </>
      }
      keteranganKaki="Pemeriksaan isian sama dengan halaman kandidat."
      kaki={
        <button type="button" onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
          Tutup
        </button>
      }
    >
      {/* `IsiModal` sudah bergulir & berjarak tepi — margin negatif membuat
          bilah alat dan latar perangkat menempel ke tepi jendela. */}
      <div className="-mx-6 -my-5">
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-zinc-100 bg-zinc-50 px-6 py-2.5">
          <SaklarSegmen<'PONSEL' | 'LAPTOP'>
            label="Lebar layar"
            nilai={ukuran}
            onPilih={setUkuran}
            pilihan={[
              { kunci: 'PONSEL', teks: 'Ponsel' },
              { kunci: 'LAPTOP', teks: 'Laptop' },
            ]}
          />
          <span className="text-meta text-tinta-redup">
            {terkirim ? 'Simulasi selesai' : langkah.length > 1 ? `Langkah ${ke + 1} dari ${langkah.length}` : 'Satu halaman'}
          </span>
          <span className="flex-1" />
          <button type="button" onClick={ulang} className={kelasTombol('sekunder', 'kecil')}>
            Ulangi dari awal
          </button>
        </div>

        <div className="flex min-h-[640px] justify-center overflow-x-auto bg-zinc-200 p-6">
          <div
            className={`h-fit shrink-0 overflow-hidden bg-brand-50 ${
              ukuran === 'PONSEL'
                ? 'w-[390px] rounded-[28px] border-[10px] border-zinc-900'
                : 'w-full max-w-[960px] rounded-xl border-8 border-zinc-900'
            }`}
          >
            {terkirim ? (
              <Ringkasan peran={peran} judul={bagian.judul} pertanyaan={pertanyaan} isian={terkirim} kembali={() => setTerkirim(null)} ulang={ulang} />
            ) : dataDiri ? (
              // Formulir data diri: komponen yang SAMA dengan halaman kandidat
              // (26 Nov 2026), tanpa alamat = tidak ada yang tersimpan atau dikirim.
              <FormDataDiri
                key={`${putaran}-${ukuran}`}
                alamat={null}
                paksa={ukuran === 'PONSEL' ? 'hp' : 'laptop'}
                forms={[bagian]}
                isianBaku={isianBaku}
                pilihan={TANPA_PILIHAN}
                awal={{ nama: 'Kandidat Contoh', email: 'kandidat.contoh@contoh.test', telepon: '081234567890', jabatan: '', posisi: '(posisi lowongan)' }}
                berlakuSampai="(tanggal batas link)"
                jadwal="(jadwal interview kandidat)"
                saatSimulasiKirim={(x) =>
                  setTerkirim(rapikanIsianKandidat({ ...x, jawaban: bersihkanTersembunyi(pertanyaan, x.jawaban) }))
                }
              />
            ) : (
              <div className="mx-auto max-w-2xl p-4 sm:p-6">
                <div className="space-y-5 rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
                  <div>
                    {/* Judul & batas = halaman kandidat asli (FormScreeningKandidat): formulir
                        data diri berjudul sendiri dan berbatas "sebelum interview". */}
                    <h1 className="text-judul-modal font-bold text-tinta">{dataDiri ? JUDUL_FORMULIR_LENGKAP : TANPA_NASKAH.judul}</h1>
                    <p className="mt-1 text-dasar text-tinta-redup">
                      {dataDiri ? (
                        BATAS_FORMULIR_LENGKAP
                      ) : (
                        <>
                          Isi paling lambat <strong>(tanggal batas link)</strong>. Sesudah itu link ini tidak bisa dibuka
                          lagi.
                        </>
                      )}
                    </p>
                    {langkah.length > 1 && (
                      <>
                        <p className="mt-3 text-meta font-medium text-tinta-redup">
                          Langkah {ke + 1} dari {langkah.length}
                          {langkah[ke].judul ? ` · ${langkah[ke].judul}` : ' · Identitas'}
                        </p>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100" aria-hidden>
                          <div className="h-full rounded-full bg-brand-600" style={{ width: `${((ke + 1) / langkah.length) * 100}%` }} />
                        </div>
                      </>
                    )}
                  </div>

                  {ke === 0 && (
                    <section className="space-y-4">
                      <h2 className="text-meta font-medium text-tinta-redup">
                        {dataDiri ? 'Identitas' : 'Data Anda'}
                      </h2>
                      <IsianBaku label={labelBaku('nama', 'Nama lengkap')} salah={pesanBaku('nama')}>
                        <input value={nama} onChange={(e) => setNama(e.target.value)} className={kotak} />
                      </IsianBaku>
                      <IsianBaku label={labelBaku('email', 'Alamat email')} salah={pesanBaku('email')}>
                        <input value={email} onChange={(e) => setEmail(e.target.value)} className={kotak} inputMode="email" />
                      </IsianBaku>
                      {dataDiri && (
                        <IsianBaku label={labelBaku('telepon', 'Nomor WhatsApp')} salah={pesanBaku('telepon')}>
                          <input value={telepon} onChange={(e) => setTelepon(e.target.value)} className={kotak} inputMode="tel" />
                        </IsianBaku>
                      )}
                      <p className="text-meta text-tinta-redup">
                        Jenjang dan posisi dipilih kandidat dari daftar lowongan, jadi tidak bisa dicoba di sini.
                      </p>
                    </section>
                  )}

                  <IsiBagian
                    bagian={bagianLangkah}
                    nomorPer={nomorPer}
                    jawaban={jawaban}
                    ubah={(id, nilai) => setJawaban((x) => ({ ...x, [id]: nilai }))}
                    baris={baris}
                    ubahBaris={(id, isiBaru) => setBaris((x) => ({ ...x, [id]: isiBaru }))}
                    pesanUntuk={(n) => masalah.find((m) => m.kunci === null && m.nomor === n)?.pesan ?? null}
                  />
                  {bagianLangkah.pertanyaan.length === 0 && ke > 0 && (
                    <p className="text-meta text-tinta-redup">(belum ada isi)</p>
                  )}

                  <section className="space-y-3 border-t border-zinc-100 pt-4">
                    {kabar && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-dasar text-rose-700">{kabar}</p>
                    )}
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                      <button
                        type="button"
                        onClick={() => pindah(ke - 1)}
                        disabled={ke === 0}
                        className={kelasTombol('sekunder', 'besar', 'w-full text-dasar sm:w-auto')}
                      >
                        Kembali
                      </button>
                      <button
                        type="button"
                        onClick={() => (terakhir ? kirim() : pindah(ke + 1))}
                        className={kelasTombol('utama', 'besar', 'w-full text-dasar sm:w-auto')}
                      >
                        {terakhir ? TANPA_NASKAH.labelSetuju : 'Lanjut'}
                      </button>
                    </div>
                  </section>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function IsianBaku({ label, salah, children }: { label: string; salah: string | null; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-dasar font-medium text-tinta">
        {label} <span className="text-rose-600">*</span>
      </span>
      {children}
      {salah && <span className="mt-1 block text-meta text-rose-700">{salah}</span>}
    </label>
  );
}

/**
 * Sesudah "Kirim": jawaban seperti dibaca HRD di jendela Tinjau. Baris tiruan
 * disusun dalam bentuk baris database lalu dibaca `susunBarisJawaban()` —
 * pembaca yang sama dengan layar HRD, bukan penampil kedua.
 */
function Ringkasan({
  peran,
  judul,
  pertanyaan,
  isian,
  kembali,
  ulang,
}: {
  peran: PeranForm;
  judul: string;
  pertanyaan: PertanyaanCoba[];
  isian: IsianKandidat;
  kembali: () => void;
  ulang: () => void;
}) {
  const masaTautan = useBatasWaktu().linkAplikasi;
  const sekarang = new Date();
  const mentah: BarisMentah = {
    id: 'coba-isi',
    jenis: peran,
    status: 'SETUJU',
    expiresAt: new Date(sekarang.getTime() + masaTautan * 86_400_000),
    createdAt: sekarang,
    firstAccessAt: sekarang,
    agreedAt: sekarang,
    declinedAt: null,
    alasanTolak: null,
    namaTujuan: null,
    emailTujuan: null,
    teleponTujuan: null,
    namaDiisi: isian.nama,
    emailDiisi: isian.email,
    jabatanDiisi: null,
    posisiDiisi: null,
    teleponDiisi: isian.telepon ?? null,
    jawaban: isian.jawaban,
    hasilTinjauan: null,
    catatanTinjauan: null,
    reviewedAt: null,
    reviewedBy: null,
    issuedBy: null,
    position: null,
    application: null,
    agreement: null,
    forms: [
      {
        form: {
          judul,
          version: null,
          peran,
          pertanyaan: pertanyaan.map((p) => ({
            id: p.id,
            label: p.label,
            bentuk: p.bentuk,
            wajib: p.wajib,
            kunci: p.kunci,
            pilihan: p.pilihan,
            tautanBahan: p.tautanBahan ?? null,
            berulang: p.berulang ?? false,
            maksBaris: p.maksBaris ?? null,
          })),
        },
      },
    ],
  };
  const b0 = susunBarisJawaban(mentah, sekarang);
  // Syarat di sini sudah berupa id layar (bukan nomor urut tersimpan) — dipasang langsung.
  const perId = new Map(pertanyaan.map((p) => [p.id, p]));
  const b = {
    ...b0,
    pertanyaan: b0.pertanyaan.map((p) => ({
      ...p,
      syarat: perId.get(p.id)?.syarat ?? null,
      subBagian: perId.get(p.id)?.subBagian ?? false,
      hint: perId.get(p.id)?.hint ?? null,
      tata: perId.get(p.id)?.tata ?? null,
    })),
  };

  return (
    <div className="space-y-3 p-4 sm:p-6">
      <p className="text-meta text-tinta-redup">
        <strong>Simulasi selesai</strong>, tidak ada yang terkirim. Begini jawabannya terbaca di jendela Tinjau.
      </p>
      {peran === 'FORM' ? (
        <TampilanDataDiri baris={b} />
      ) : (
        <>
          <KartuIsianBaku baris={b} />
          <KartuJawaban baris={b} pertanyaan={b.pertanyaan} />
        </>
      )}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
        <button type="button" onClick={kembali} className={kelasTombol('sekunder', 'sedang')}>
          Kembali ke langkah terakhir
        </button>
        <button type="button" onClick={ulang} className={kelasTombol('utama', 'sedang')}>
          Ulangi dari awal
        </button>
      </div>
    </div>
  );
}
