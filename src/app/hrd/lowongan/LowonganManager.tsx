'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useMemo, useState } from 'react';
import { opsiLowongan, pisahLowongan } from '@/lib/lowongan-pilihan';
import {
  JENJANG_JABATAN,
  LABEL_STATUS_LOWONGAN,
  bacaAnggaran,
  namaLowongan,
  type StatusLowongan,
} from '@/lib/lowongan';
import type { DepartemenPilihan } from '@/lib/departemen';
import type { RingkasGabung } from '@/lib/posisi';
import { IconCari, IconLowongan } from '../_ui/Icons';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_KARTU } from '../_ui/Kartu';
import { KELAS_ISIAN, KELAS_LABEL, KELAS_TAUTAN } from '../_ui/Isian';
import { PilihDepartemen } from './PilihDepartemen';

/**
 * Satu lowongan sebagai ringkasan kartu (mockup `PL-Lowongan`, Tahap H2).
 *
 * BACA-SAJA seluruhnya. Yang mengubahnya halaman Rincian lowongan — kartu ini
 * cuma menjawab "lowongan ini sudah siap dikirimi pelamar atau belum" sambil
 * memandang daftar.
 */
export type BarisLowongan = {
  id: string;
  nama: string;
  aktif: boolean;
  lamaran: number;
  sesi: number;
  /**
   * Kandidat yang prosesnya MASIH BERJALAN — `hitungBerjalanPerLowongan()`,
   * aturan yang sama dengan tab Progress rekrutmen. Disebut sebelum lowongan
   * ditutup (keputusan HRD 21 Oktober 2026).
   */
  berjalan: number;
  jabatan: string | null;
  posisi: string | null;
  departemen: string | null;
  /** Bentuk `YYYY-MM-DD`. */
  openAt: string | null;
  closeAt: string | null;
  kuota: number | null;
  /** Tautan SoW Google Docs — masuk ke pesan prescreening WA lewat `{{sow}}`. */
  sowUrl: string | null;
  /** Sebutan anggaran gaji, HANYA HRD. null = tidak diisi. */
  anggaran: string | null;
  status: StatusLowongan;
  prescreening: {
    mode: 'WHATSAPP' | 'APLIKASI';
    /** Menurut `memakaiPrescreening()` — aturan yang sama dengan corong. */
    dipakai: boolean;
    /** Mode WhatsApp tanpa template. */
    tanpaTemplate: boolean;
    /** Judul + versi soal prescreening yang dipasang. */
    judul: string[];
  };
  paket: { kode: string; nama: string; aktif: boolean }[];
  ujian: string[];
  user: { jumlah: number; ikutInterview: number };
};

const WARNA_STATUS: Record<StatusLowongan, string> = {
  BUKA: 'border-brand-200 bg-brand-50 text-brand-800',
  BELUM_BUKA: 'border-zinc-200 bg-zinc-100 text-zinc-600',
  LEWAT_TANGGAL: 'border-amber-200 bg-amber-50 text-amber-800',
  DITUTUP: 'border-zinc-200 bg-zinc-100 text-tinta-redup',
};

// Kelas dari komponen bersama (mockup Oktober 2026), diberi nama setempat
// supaya pemakaiannya di berkas ini tidak perlu ditulis ulang satu per satu.
const kartu = `${KELAS_KARTU} p-5`;
const kotakIsian = `${KELAS_ISIAN} w-full`;
const labelIsian = `block ${KELAS_LABEL}`;
const tombolKecil = kelasTombol('sekunder');
const tombolUtama = kelasTombol('utama', 'sedang');

/** Tanggal untuk dibaca orang, bukan untuk kotak isian. */
function tanggalTampil(iso: string | null): string {
  if (!iso) return '—';
  const [t, b, h] = iso.split('-');
  const bulan = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ][Number(b) - 1];
  return `${Number(h)} ${bulan} ${t}`;
}

/**
 * Isian formulir "Buka lowongan baru" di bidang kanan.
 *
 * `nama` DIBUANG dari sini 31 Agustus 2026 — ia sekarang dihitung dari jenjang +
 * posisi lewat `namaLowongan()`. Menyimpannya sebagai state ketiga berarti tiga
 * tempat untuk dua keterangan, dan yang ketiga pasti berselisih suatu hari.
 */
type FormBaru = {
  jabatan: string;
  posisi: string;
  departemenId: string;
  kuota: string;
  openAt: string;
  closeAt: string;
  anggaranMin: string;
  anggaranMax: string;
};

const FORM_KOSONG: FormBaru = {
  jabatan: '',
  posisi: '',
  departemenId: '',
  kuota: '',
  openAt: '',
  closeAt: '',
  anggaranMin: '',
  anggaranMax: '',
};

/**
 * Kelola daftar lowongan: buka baru, rinci, tutup, gabungkan, hapus.
 *
 * Bentuknya **kartu dalam kisi 2/3 + formulir menetap di 1/3 kanan**, mengikuti
 * `ui-reference/src/components/LowonganScreen.tsx`. Menggantikan tabel tujuh
 * kolom. Alasannya bukan selera: sejak pemetaan naskah/form/tes pindah ke
 * halaman Dokumen & Form, yang dikerjakan orang di halaman ini hampir selalu
 * **membuka lowongan baru** — dan pada bentuk tabel, kotak isiannya menumpang di
 * kepala panel dengan satu kotak sempit yang hanya muat nama.
 *
 * Sejak 26 Agustus 2026 halaman ini TIDAK LAGI memilih naskah, form, maupun
 * paket tes. Isinya tetap DITAMPILKAN di tiap kartu, karena "lowongan ini sudah
 * siap dikirimi pelamar atau belum" adalah pertanyaan yang dibaca sambil
 * memandang daftar lowongan, bukan sambil menyusun naskah.
 *
 * Tindakan yang mirip tapi akibatnya jauh berbeda, jadi masing-masing dijelaskan
 * di tempatnya:
 *
 *  - **Rincian** — jenjang, posisi, masa buka, jumlah dicari. Bisa diubah kapan saja.
 *  - **Tutup** — lowongan tidak lagi diusulkan, data lama utuh. Bisa dibuka lagi.
 *  - **Namanya tidak disunting langsung** — ia dihitung dari jenjang + posisi,
 *    jadi yang menggantinya adalah tombol Rincian. Kotak ketik tersendiri akan
 *    tertimpa sendiri pada penyimpanan rincian berikutnya.
 *  - **Gabungkan** — dua baris jadi satu. TIDAK BISA DIBATALKAN.
 *  - **Hapus** — hanya untuk yang belum pernah dipakai sama sekali.
 */
export default function LowonganManager({
  baris,
  departemen,
  belumDipetakan,
  admin,
}: {
  baris: BarisLowongan[];
  departemen: DepartemenPilihan[];
  /** Ketikan bebas dari lamaran lama yang belum punya lowongan bakunya. */
  belumDipetakan: { teks: string; jumlah: number }[];
  admin: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);
  const [cari, setCari] = useState('');
  const [form, setForm] = useState<FormBaru>(FORM_KOSONG);
  const [gabungId, setGabungId] = useState<string | null>(null);
  const [gabungKe, setGabungKe] = useState('');
  /**
   * Pratinjau penggabungan (temuan audit 1): dibaca begitu tujuan dipilih, dan
   * tombol Gabungkan mati sampai ada — menggabung tidak bisa dibatalkan, jadi
   * yang ikut pindah harus terbaca sebelum ditekan, bukan sesudahnya.
   */
  const [pratinjau, setPratinjau] = useState<PratinjauGabung>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);

  async function pilihTujuan(dariId: string, keId: string) {
    setGabungKe(keId);
    if (!keId) return setPratinjau(null);
    setPratinjau('memuat');
    const res = await fetch(`/api/hrd/lowongan/${dariId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'PRATINJAU_GABUNG', keId }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setPratinjau(res?.ok ? (json as RingkasGabung) : { galat: json.message ?? 'Pratinjau gagal dibaca.' });
  }

  async function panggil(url: string, init: RequestInit, tag: string) {
    setBusy(tag);
    setError(null);
    setKabar(null);
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  const tersaring = useMemo(() => {
    const k = cari.trim().toLowerCase();
    if (!k) return baris;
    return baris.filter(
      (b) =>
        b.nama.toLowerCase().includes(k) ||
        (b.jabatan ?? '').toLowerCase().includes(k) ||
        (b.posisi ?? '').toLowerCase().includes(k),
    );
  }, [baris, cari]);

  // Lowongan ditutup disembunyikan secara bawaan (M1) — aturan bersama
  // `pisahLowongan()`, bukan saringan sendiri.
  const { dibuka, ditutup } = pisahLowongan(tersaring);
  const [tampilDitutup, setTampilDitutup] = useState(false);

  function bacaKuota(teks: string): number | null | 'salah' {
    if (teks.trim() === '') return null;
    const n = Number(teks);
    return Number.isInteger(n) && n >= 1 && n <= 999 ? n : 'salah';
  }

  /**
   * Nama hasil hitungan, untuk pratinjau dan untuk menentukan tombolnya hidup.
   *
   * `null` berarti salah satu bagiannya belum diisi — dan itu sekaligus satu
   * satunya syarat tombolnya: nama yang tidak bisa dihitung berarti lowongan yang
   * tidak bisa dinamai.
   */
  const namaBaru = namaLowongan(form.jabatan, form.posisi);

  /**
   * Membuka lowongan baru: satu permintaan membuat barisnya, satu lagi mengisi
   * masa buka & jumlah dicarinya.
   *
   * Jenjang + posisi ikut di permintaan PERTAMA sejak 31 Agustus 2026 — keduanya
   * yang menyusun namanya, jadi baris tanpa keduanya adalah baris yang namanya
   * tidak bisa dihitung ulang. Yang tinggal di permintaan kedua hanya rincian
   * yang memang boleh kosong.
   *
   * Tetap dipisah dua: kalau yang kedua gagal, lowongannya **tetap terbentuk**
   * dan kabarnya menyebutkan itu. Membatalkan pembuatan hanya karena satu tanggal
   * keliru berarti mengetik ulang semuanya.
   *
   * **Permintaan kedua MENGULANG jenjang & posisi**, dan itu bukan kelebihan:
   * `RINCI` menulis ulang kedua kolom itu apa adanya, jadi mengirimnya tanpa
   * keduanya akan mengosongkan yang barusan tersimpan — lalu namanya tidak bisa
   * dihitung ulang lagi.
   */
  async function bukaLowongan() {
    const kuota = bacaKuota(form.kuota);
    if (kuota === 'salah') {
      setError('Jumlah yang dicari harus bilangan bulat antara 1 dan 999.');
      return;
    }
    if (!namaBaru) {
      setError('Jenjang jabatan dan posisi wajib diisi — keduanya menyusun nama lowongannya.');
      return;
    }
    const anggaran = bacaAnggaran(form.anggaranMin, form.anggaranMax);
    if (!anggaran.ok) {
      setError(anggaran.alasan);
      return;
    }

    const out = await panggil(
      '/api/hrd/lowongan',
      {
        method: 'POST',
        body: JSON.stringify({ jabatan: form.jabatan.trim(), posisi: form.posisi.trim() }),
      },
      'tambah',
    );
    if (!out) return;

    // Route pembuatan mengembalikan `{ ok, posisi }`. Dibaca dengan hati-hati,
    // bukan diasumsikan: kalau bentuknya berubah suatu hari, yang terjadi cukup
    // "rinciannya belum tersimpan" — bukan halaman yang gagal.
    const dibuat = out.posisi as { id?: string; updatedAt?: string } | undefined;
    const id = typeof dibuat?.id === 'string' ? dibuat.id : null;
    // Penjaga dua HRD wajib untuk RINCI (22 Oktober 2026) — baris yang barusan
    // dibuat membawa `updated_at`-nya sendiri.
    const diubahPada = typeof dibuat?.updatedAt === 'string' ? dibuat.updatedAt : null;
    const adaRincian =
      form.openAt !== '' ||
      form.closeAt !== '' ||
      kuota !== null ||
      form.departemenId !== '' ||
      anggaran.min !== null ||
      anggaran.max !== null;

    if (id && adaRincian) {
      const rinci = await panggil(
        `/api/hrd/lowongan/${id}`,
        {
          method: 'POST',
          body: JSON.stringify({
            action: 'RINCI',
            diubahPada,
            jabatan: form.jabatan.trim(),
            posisi: form.posisi.trim(),
            openAt: form.openAt || null,
            closeAt: form.closeAt || null,
            kuota,
            departemenId: form.departemenId || null,
            anggaranMin: anggaran.min,
            anggaranMax: anggaran.max,
          }),
        },
        'tambah-rinci',
      );
      if (!rinci) {
        setError(
          `Lowongan “${namaBaru}” sudah dibuat, tetapi departemen, masa buka, jumlah dicari, ` +
            'dan anggarannya belum tersimpan. Perbaiki lewat tombol Rincian di kartunya.',
        );
        setForm(FORM_KOSONG);
        return;
      }
    }

    setKabar(`Lowongan “${namaBaru}” dibuka.`);
    setForm(FORM_KOSONG);
  }

  return (
    <>
      {error && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-meta font-semibold text-rose-700">
          {error}
        </p>
      )}
      {kabar && (
        <p className="mt-4 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-meta font-semibold text-brand-800">
          {kabar}
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-3 2xl:grid-cols-4">
        {/* ---------- Kiri: kisi kartu lowongan ---------- */}
        <div className="space-y-4 lg:col-span-2 2xl:col-span-3">
          <div className="flex items-center gap-3 rounded-xl border border-zinc-100 bg-white p-4 shadow-kartu">
            <div className="relative flex-1">
              <IconCari className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari lowongan, jenjang, atau posisi…"
                aria-label="Cari lowongan"
                className={`${KELAS_ISIAN} w-full pl-9`}
              />
            </div>
            <span className="shrink-0 text-label font-semibold text-zinc-400">
              Menampilkan {dibuka.length + (tampilDitutup ? ditutup.length : 0)} dari {baris.length}
            </span>
          </div>

          {baris.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center text-meta text-tinta-redup">
              Belum ada lowongan. Buka satu lewat formulir di kanan, atau jalankan{' '}
              <code>npm run posisi:rapikan</code> untuk menyusunnya dari lamaran yang sudah
              tercatat.
            </div>
          ) : tersaring.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-12 text-center text-meta text-tinta-redup">
              Tidak ada lowongan yang cocok dengan “{cari}”.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {[...dibuka, ...(tampilDitutup ? ditutup : [])].map((b, i) => (
                <Fragment key={b.id}>
                {/* Lowongan DITUTUP disembunyikan secara bawaan (M1); kalau
                    ditampilkan, mereka berkumpul di bawah kepala sendiri. */}
                {tampilDitutup && i === dibuka.length && (
                  <div className="col-span-full mt-2 flex flex-wrap items-baseline gap-x-2">
                    <span className="text-label font-semibold uppercase tracking-label text-soil">
                      Lowongan ditutup
                    </span>
                    <span className="text-meta text-tinta-redup">
                      Tidak muncul di pilihan posisi, saringan, maupun daftar Dokumen.
                    </span>
                  </div>
                )}
                <KartuLowongan
                  b={b}
                  admin={admin}
                  banyakBaris={baris.length > 1}
                  busy={busy}
                  sedangGabung={gabungId === b.id}
                  gabungKe={gabungKe}
                  setGabungKe={(v) => void pilihTujuan(b.id, v)}
                  pratinjau={gabungId === b.id ? pratinjau : null}
                  sedangHapus={hapusId === b.id}
                  daftarLain={opsiLowongan(baris.filter((o) => o.id !== b.id))}
                  onToggleAktif={() =>
                    panggil(
                      `/api/hrd/lowongan/${b.id}`,
                      { method: 'POST', body: JSON.stringify({ action: 'AKTIF', aktif: !b.aktif }) },
                      `aktif-${b.id}`,
                    )
                  }
                  onMulaiGabung={() => {
                    setGabungId(gabungId === b.id ? null : b.id);
                    setGabungKe('');
                    setPratinjau(null);
                    setHapusId(null);
                  }}
                  onBatalGabung={() => setGabungId(null)}
                  onMulaiHapus={() => {
                    setHapusId(hapusId === b.id ? null : b.id);
                    setGabungId(null);
                  }}
                  onBatalHapus={() => setHapusId(null)}
                  onGabung={async () => {
                    const out = await panggil(
                      `/api/hrd/lowongan/${b.id}`,
                      {
                        method: 'POST',
                        body: JSON.stringify({ action: 'GABUNG', keId: gabungKe }),
                      },
                      `gabung-${b.id}`,
                    );
                    if (out) {
                      const r = out as unknown as RingkasGabung;
                      setGabungId(null);
                      setPratinjau(null);
                      setKabar(
                        `“${r.dari}” digabungkan ke “${r.ke}” — ${r.lamaran} lamaran, ${r.sesi} kandidat, ` +
                          `${r.prescreening} catatan prescreening, ${r.userPindah.length + r.userDigabung.length} user peminta, ` +
                          `dan ${r.tautanHasil} tautan hasil ikut dipindahkan` +
                          (r.templateDibuang > 0 ? `; ${r.templateDibuang} template lowongan asal dibuang (memakai template tujuan).` : '.'),
                      );
                    }
                  }}
                  onHapus={async () => {
                    const out = await panggil(
                      `/api/hrd/lowongan/${b.id}`,
                      { method: 'DELETE' },
                      `hapus-${b.id}`,
                    );
                    if (out) {
                      setHapusId(null);
                      setKabar(`Lowongan “${b.nama}” dihapus.`);
                    }
                  }}
                />
                </Fragment>
              ))}
            </div>
          )}

          {ditutup.length > 0 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setTampilDitutup((v) => !v)}
                aria-expanded={tampilDitutup}
                className="rounded-lg px-3 py-1.5 text-meta text-zinc-600 hover:bg-zinc-100"
              >
                {tampilDitutup ? (
                  <span className="font-medium text-brand-700">Sembunyikan lowongan ditutup</span>
                ) : (
                  <>
                    {ditutup.length} lowongan ditutup tidak ditampilkan ·{' '}
                    <span className="font-medium text-brand-700">Tampilkan</span>
                  </>
                )}
              </button>
            </div>
          )}

          {belumDipetakan.length > 0 && (
            <div className={kartu}>
              <p className={labelIsian}>
                Ketikan lama yang belum masuk daftar ({belumDipetakan.length})
              </p>
              <p className="mt-1.5 text-meta leading-relaxed text-tinta-redup">
                Lamaran ini tercatat sebelum daftar lowongan ada, jadi posisinya masih berupa
                ketikan lepas dan <strong>belum ikut terhitung</strong> di laporan per lowongan.
                Jalankan <code>npm run posisi:rapikan</code> sekali untuk memasukkan semuanya —
                perintah itu menyusun daftar lowongan dari ketikan yang sudah ada, tanpa mengubah
                teks aslinya.
              </p>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {belumDipetakan.map((x) => (
                  <li
                    key={x.teks}
                    className="rounded-full bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-600"
                  >
                    {x.teks}{' '}
                    <span className="font-bold tabular-nums text-tinta-redup">×{x.jumlah}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* ---------- Kanan: buka lowongan baru ---------- */}
        <div className={`${kartu} space-y-4 lg:sticky lg:top-[72px]`}>
          <div className="border-b border-zinc-100 pb-3">
            <h2 className="flex items-center gap-1.5 text-label font-semibold uppercase tracking-label text-soil">
              <IconLowongan className="h-4 w-4 text-brand-600" />
              Buka lowongan baru
            </h2>
            <p className="mt-1 text-meta leading-relaxed text-tinta-redup">
              <strong>Jenjang jabatan</strong> dan <strong>posisi</strong> yang wajib — keduanya
              menyusun nama lowongannya. Sisanya boleh menyusul lewat tombol Rincian.
            </p>
          </div>

          <div className="space-y-3">
            {/* Jenjang & posisi berdampingan dan di paling atas: keduanya satu
                keterangan yang dipecah dua, bukan dua isian yang berdiri
                sendiri. Kotak "Dicari (orang)" yang dulu menyelip di antaranya
                dipindah ke bawah — ia tidak ada hubungannya dengan nama. */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelIsian} htmlFor="baru-jabatan">
                  Jenjang jabatan <span className="text-status-critical">*</span>
                </label>
                <input
                  id="baru-jabatan"
                  list="daftar-jenjang"
                  value={form.jabatan}
                  onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                  placeholder="Internship / Magang"
                  maxLength={80}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
              <div>
                <label className={labelIsian} htmlFor="baru-posisi">
                  Posisi <span className="text-status-critical">*</span>
                </label>
                <input
                  id="baru-posisi"
                  value={form.posisi}
                  onChange={(e) => setForm({ ...form, posisi: e.target.value })}
                  placeholder="Data Analyst"
                  maxLength={120}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
            </div>

            {/**
             * Nama hasil hitungannya DIPERLIHATKAN sebelum disimpan.
             *
             * Nama yang disusun program tanpa ditampilkan adalah nama yang baru
             * ketahuan keliru setelah dipakai — dan ia bukan sekadar tulisan di
             * kartu: inilah yang dicocokkan dengan ketikan posisi di subjek email
             * lamaran. Jenjang bertanda garis miring dipendekkan sampai sebelum
             * garisnya ("Internship / Magang" → "Internship"), dan itu justru
             * yang paling perlu terlihat.
             */}
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
              <p className="text-label font-semibold uppercase tracking-label text-soil">
                Nama lowongan
              </p>
              <p
                className={`mt-0.5 text-isi font-bold ${
                  namaBaru ? 'text-tinta' : 'text-zinc-400'
                }`}
              >
                {namaBaru ?? 'terisi sendiri dari jenjang + posisi'}
              </p>
              <p className="mt-1 text-meta leading-relaxed text-tinta-redup">
                Inilah yang dicocokkan dengan ketikan posisi di subjek email lamaran. Besar-kecil
                huruf dan spasi berlebih diabaikan.
              </p>
            </div>

            <div>
              <label className={labelIsian} htmlFor="baru-departemen">
                Departemen
              </label>
              <PilihDepartemen
                id="baru-departemen"
                daftar={departemen}
                nilai={form.departemenId}
                ubah={(id) => setForm({ ...form, departemenId: id })}
              />
            </div>

            <div>
              <label className={labelIsian} htmlFor="baru-kuota">
                Dicari (orang)
              </label>
              <input
                id="baru-kuota"
                type="number"
                min={1}
                max={999}
                value={form.kuota}
                onChange={(e) => setForm({ ...form, kuota: e.target.value })}
                placeholder="—"
                className={`mt-1 ${kotakIsian} tabular-nums`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelIsian} htmlFor="baru-buka">
                  Tanggal buka
                </label>
                <input
                  id="baru-buka"
                  type="date"
                  value={form.openAt}
                  onChange={(e) => setForm({ ...form, openAt: e.target.value })}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
              <div>
                <label className={labelIsian} htmlFor="baru-tutup">
                  Tanggal tutup
                </label>
                <input
                  id="baru-tutup"
                  type="date"
                  value={form.closeAt}
                  onChange={(e) => setForm({ ...form, closeAt: e.target.value })}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
            </div>

            <div>
              <p className={labelIsian}>Anggaran gaji (opsional · hanya terlihat HRD)</p>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <input
                  value={form.anggaranMin}
                  onChange={(e) => setForm({ ...form, anggaranMin: e.target.value })}
                  placeholder="Rp min"
                  aria-label="Anggaran minimum"
                  inputMode="numeric"
                  className={`${kotakIsian} tabular-nums`}
                />
                <input
                  value={form.anggaranMax}
                  onChange={(e) => setForm({ ...form, anggaranMax: e.target.value })}
                  placeholder="Rp maks"
                  aria-label="Anggaran maksimum"
                  inputMode="numeric"
                  className={`${kotakIsian} tabular-nums`}
                />
              </div>
            </div>

            <button
              onClick={bukaLowongan}
              disabled={namaBaru === null || busy === 'tambah' || busy === 'tambah-rinci'}
              className={`w-full ${tombolUtama}`}
            >
              {busy === 'tambah' || busy === 'tambah-rinci' ? 'Menyimpan…' : '+ Buka lowongan'}
            </button>
          </div>

          <p className="text-meta leading-relaxed text-tinta-redup">
            Prescreening, SoW, paket tes, dan user diatur di <strong>Rincian</strong> setelah
            lowongan dibuat.
          </p>
        </div>
      </div>

      {/* Daftar usulan jenjang, bukan daftar tertutup — jenjang di luar kelima
          ini tetap boleh diketik. */}
      <datalist id="daftar-jenjang">
        {JENJANG_JABATAN.map((j) => (
          <option key={j} value={j} />
        ))}
      </datalist>

    </>
  );
}

/**
 * Satu lowongan sebagai kartu.
 *
 * Menggantikan satu baris tabel. Bedanya bukan cuma bentuk: pada baris tabel,
 * naskah/form/tes berdesakan di satu sel sempit dan hampir selalu terpotong,
 * sedangkan pertanyaan yang dibawa ketiganya — "sudah siap dikirimi pelamar
 * atau belum" — justru yang paling sering dibaca di halaman ini.
 */
function KartuLowongan({
  b,
  admin,
  banyakBaris,
  busy,
  sedangGabung,
  gabungKe,
  setGabungKe,
  pratinjau,
  sedangHapus,
  daftarLain,
  onToggleAktif,
  onMulaiGabung,
  onBatalGabung,
  onGabung,
  onMulaiHapus,
  onBatalHapus,
  onHapus,
}: {
  b: BarisLowongan;
  admin: boolean;
  banyakBaris: boolean;
  busy: string | null;
  sedangGabung: boolean;
  gabungKe: string;
  setGabungKe: (v: string) => void;
  pratinjau: PratinjauGabung;
  sedangHapus: boolean;
  daftarLain: BarisLowongan[];
  onToggleAktif: () => void;
  onMulaiGabung: () => void;
  onBatalGabung: () => void;
  onGabung: () => void;
  onMulaiHapus: () => void;
  onBatalHapus: () => void;
  onHapus: () => void;
}) {
  const terpakai = b.lamaran + b.sesi;
  /**
   * Menutup lowongan yang masih punya kandidat berjalan DITEGASKAN dulu
   * (keputusan HRD 21 Oktober 2026). Bukan karena ada yang terputus — proses
   * mereka tetap jalan — melainkan supaya yang menutup tahu baris-baris itu akan
   * bertanda "lowongan ditutup" di Progress rekrutmen. Membuka lagi tidak perlu
   * ditanyakan.
   */
  const [tanyaTutup, setTanyaTutup] = useState(false);
  const tekanSaklar = () => {
    if (b.aktif && b.berjalan > 0) setTanyaTutup((v) => !v);
    else onToggleAktif();
  };
  const masa =
    b.openAt || b.closeAt
      ? `dibuka ${tanggalTampil(b.openAt)} – ${b.closeAt ? tanggalTampil(b.closeAt) : 'tanpa batas'}`
      : 'dibuka tanpa batas';
  const tesMati = b.paket.some((p) => !p.aktif);

  return (
    <div
      className={`flex flex-col justify-between gap-4 rounded-xl border p-5 transition ${
        b.status === 'DITUTUP' ? 'border-zinc-200 bg-zinc-50' : 'border-zinc-100 bg-white shadow-kartu'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {/* Namanya dihitung dari jenjang + posisi, dan diubah lewat Rincian. */}
            <h3
              className={`text-dasar font-semibold leading-snug ${b.status === 'DITUTUP' ? 'text-zinc-700' : 'text-tinta'}`}
            >
              {b.nama}
            </h3>
            <p className="text-meta text-tinta-redup">
              {[
                b.departemen ?? 'departemen belum dipilih',
                // Jam saklar dimatikan tidak tercatat; yang ada tanggal tutup
                // yang diisi HRD, kalau ada.
                b.status === 'DITUTUP' ? (b.closeAt ? `ditutup ${tanggalTampil(b.closeAt)}` : 'ditutup') : masa,
                b.kuota === null ? null : `dicari ${b.kuota}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {b.status !== 'BUKA' && b.status !== 'DITUTUP' && (
              <span
                className={`inline-block rounded-full border px-2 py-0.5 text-label font-semibold ${WARNA_STATUS[b.status]}`}
              >
                {LABEL_STATUS_LOWONGAN[b.status]}
              </span>
            )}
            {/* Lowongan ditutup yang masih punya kandidat berjalan (M1, mockup
                PL-Lowongan-Ditutup): prosesnya tetap jalan, dan jalannya ke
                kandidat-kandidat itu disebut di kartu. */}
            {b.status === 'DITUTUP' &&
              (b.berjalan > 0 ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-label font-semibold text-amber-800">
                    {b.berjalan} kandidat masih berjalan
                  </span>
                  <Link href={`/hrd/lamaran?posisi=${encodeURIComponent(b.id)}`} className={`text-meta ${KELAS_TAUTAN}`}>
                    Lihat di Progress rekrutmen
                  </Link>
                </span>
              ) : (
                <span className="block text-meta text-tinta-redup">Tidak ada kandidat berjalan</span>
              ))}
          </div>

          {/* Saklar buka/tutup ditaruh di pojok, bentuknya saklar sungguhan —
              inilah tindakan yang paling sering dipakai pada satu lowongan. */}
          <button
            onClick={tekanSaklar}
            disabled={busy === `aktif-${b.id}`}
            aria-pressed={b.aktif}
            title={b.aktif ? 'Tutup lowongan' : 'Buka lagi'}
            className={`relative h-5 w-[34px] shrink-0 rounded-full transition disabled:opacity-50 ${
              b.aktif ? 'bg-brand-600' : 'bg-zinc-300'
            }`}
          >
            <span className="sr-only">{b.aktif ? 'Tutup lowongan' : 'Buka lagi'}</span>
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                b.aktif ? 'left-4' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        {/* Ringkasan pemetaan — BACA-SAJA. Yang mengubahnya halaman Rincian. */}
        {tanyaTutup && b.aktif && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-meta leading-relaxed text-amber-900">
              <strong className="tabular-nums">{b.berjalan} kandidat</strong> lowongan ini masih
              berjalan. Menutupnya <strong>tidak menghentikan</strong> proses mereka — tes, interview,
              dan penawaran tetap jalan — tapi barisnya di Progress rekrutmen akan bertanda{' '}
              <strong>“lowongan ditutup”</strong>, dan lowongan ini berhenti diusulkan untuk lamaran
              baru.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => {
                  setTanyaTutup(false);
                  onToggleAktif();
                }}
                disabled={busy === `aktif-${b.id}`}
                className={kelasTombol('utama')}
              >
                Tutup lowongan
              </button>
              <button onClick={() => setTanyaTutup(false)} className={`${tombolKecil} bg-white`}>
                Batal
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-0.5 rounded-[10px] border border-zinc-100 bg-zinc-50 px-3 py-2.5 text-isi">
          <BarisRingkas label="Prescreening">
            {b.prescreening.dipakai ? (
              <>
                {b.prescreening.judul.length > 0
                  ? b.prescreening.judul.join(', ')
                  : 'soal ditulis di template'}{' '}
                {b.prescreening.tanpaTemplate && (
                  <span className="text-amber-800">(belum ada template WA — pelamar tertahan di Lolos CV) </span>
                )}
                <span className="text-tinta-redup">
                  {b.prescreening.mode === 'WHATSAPP' ? 'WhatsApp' : 'lewat aplikasi'}
                </span>
              </>
            ) : (
              <span className="text-tinta-redup">
                tidak dipakai — Lolos CV dilewati
              </span>
            )}
          </BarisRingkas>
          <BarisRingkas label="SoW">
            {b.sowUrl ? (
              <a href={b.sowUrl} target="_blank" rel="noopener noreferrer" className={KELAS_TAUTAN} title={b.sowUrl}>
                tautan Google Docs ✓
              </a>
            ) : (
              <span className="text-tinta-redup">—</span>
            )}
          </BarisRingkas>
          <BarisRingkas label="Psikotes">
            {b.paket.length === 0 ? (
              <span className="text-tinta-redup">tidak dipakai</span>
            ) : (
              <span title={b.paket.map((p) => p.nama).join(', ')}>
                {b.paket.length} tes
                {tesMati && <span className="text-amber-800"> · ada yang dimatikan — link tidak bisa terbit</span>}
              </span>
            )}
          </BarisRingkas>
          <BarisRingkas label="Tes teknis">
            {b.ujian.length === 0 ? (
              <span className="text-tinta-redup">tidak dipakai</span>
            ) : (
              b.ujian.join(', ')
            )}
          </BarisRingkas>
          <BarisRingkas label="User">
            {b.user.jumlah === 0 ? (
              <span className="text-tinta-redup">belum ada user</span>
            ) : (
              `${b.user.jumlah} · ${b.user.ikutInterview} ikut interview`
            )}
          </BarisRingkas>
        </div>

        <p className="text-meta text-tinta-redup">
          Anggaran {b.anggaran ? `${b.anggaran} · hanya HRD` : 'tidak diisi'} · {b.lamaran} lamaran ·{' '}
          {b.sesi} kandidat · {b.berjalan} masih berjalan
        </p>
      </div>

      <div className="space-y-2 border-t border-zinc-100 pt-3">
        <div className="flex flex-wrap gap-1.5">
          <Link href={`/hrd/pengaturan-lowongan/${b.id}`} className={tombolKecil}>
            Rincian
          </Link>
          {admin && banyakBaris && (
            <button onClick={onMulaiGabung} className={tombolKecil}>
              Gabungkan
            </button>
          )}
          {/*
            Tombol Hapus SELALU muncul untuk admin, walau nanti ditolak.
            Aturannya sama dengan hapus versi naskah di Dokumen & Form: alasan
            penolakannya — berapa lamaran dan kandidat yang menunjuk lowongan ini,
            dan apa yang benar dilakukan sebagai gantinya — justru itulah yang
            perlu dibaca HRD. Menyembunyikan tombolnya hanya menyembunyikan
            keterangan itu, lalu orangnya mengira fiturnya memang tidak ada.
          */}
          {admin && (
            <button
              onClick={onMulaiHapus}
              className={
                sedangHapus
                  ? kelasTombol('bahayaGaris', 'kecil', 'bg-rose-50')
                  : kelasTombol('bahayaGaris')
              }
            >
              Hapus
            </button>
          )}
        </div>

        {sedangHapus &&
          (terpakai === 0 ? (
            <div className="rounded-lg border border-rose-300 bg-rose-50 p-3">
              <p className="text-meta leading-relaxed text-rose-900">
                <strong>{b.nama}</strong> dihapus dari daftar. Lowongan ini{' '}
                <strong>belum pernah dipakai</strong> — tidak ada lamaran maupun kandidat yang
                terpengaruh. <strong>Tidak bisa dibatalkan.</strong>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button
                  onClick={onHapus}
                  disabled={busy === `hapus-${b.id}`}
                  className={kelasTombol('bahaya')}
                >
                  {busy === `hapus-${b.id}` ? 'Menghapus…' : 'Hapus sekarang'}
                </button>
                <button onClick={onBatalHapus} className={`${tombolKecil} bg-white`}>
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-meta leading-relaxed text-amber-900">
                <strong>Tidak bisa dihapus.</strong> Ada{' '}
                <strong className="tabular-nums">{b.lamaran} lamaran</strong> dan{' '}
                <strong className="tabular-nums">{b.sesi} kandidat</strong> yang menunjuk lowongan
                ini. Menghapusnya akan memutus hubungan itu tanpa peringatan apa pun, dan laporan
                per lowongan untuk periode itu langsung berubah.
              </p>
              <p className="mt-1.5 text-meta leading-relaxed text-amber-900">
                Yang benar: <strong>Tutup</strong> lowongannya lewat saklar di atas — data lamanya
                utuh dan bisa dibuka lagi kapan saja. Kalau ini sebenarnya lowongan yang sama
                dengan yang lain, pakai <strong>Gabungkan</strong>.
              </p>
              <button onClick={onBatalHapus} className={`${tombolKecil} mt-2 bg-white`}>
                Mengerti
              </button>
            </div>
          ))}

        {sedangGabung && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-meta leading-relaxed text-amber-900">
              Seluruh lamaran, kandidat, catatan prescreening, user peminta beserta tautan hasilnya,
              dan template <strong>{b.nama}</strong> dipindahkan ke lowongan yang dipilih, lalu{' '}
              <strong>{b.nama}</strong> dihapus. Paket tes, dokumen, SoW, departemen, dan anggaran
              yang berlaku milik lowongan <strong>tujuan</strong>.{' '}
              <strong>Tidak bisa dibatalkan.</strong>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <select
                value={gabungKe}
                onChange={(e) => setGabungKe(e.target.value)}
                aria-label="Gabungkan ke lowongan"
                className={`${KELAS_ISIAN} min-w-0 flex-1`}
              >
                <option value="">— pilih lowongan tujuan —</option>
                {daftarLain.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nama}
                  </option>
                ))}
              </select>
              <button
                onClick={onGabung}
                disabled={
                  !gabungKe ||
                  busy === `gabung-${b.id}` ||
                  pratinjau === null ||
                  pratinjau === 'memuat' ||
                  'galat' in pratinjau ||
                  pratinjau.halangan !== null
                }
                className={kelasTombol('bahaya')}
              >
                {busy === `gabung-${b.id}` ? 'Menggabungkan…' : 'Gabungkan'}
              </button>
              <button onClick={onBatalGabung} className={`${tombolKecil} bg-white`}>
                Batal
              </button>
            </div>
            {gabungKe && <IsiPratinjauGabung p={pratinjau} />}
          </div>
        )}
      </div>
    </div>
  );
}

type PratinjauGabung = RingkasGabung | 'memuat' | { galat: string } | null;

/** Apa yang ikut pindah kalau digabung — dibaca server, sebelum tombolnya ditekan. */
function IsiPratinjauGabung({ p }: { p: PratinjauGabung }) {
  if (p === null) return null;
  if (p === 'memuat') return <p className="mt-2 text-meta text-amber-900">Membaca yang akan ikut pindah…</p>;
  if ('galat' in p) return <p className="mt-2 text-meta text-rose-700">{p.galat}</p>;
  const user = p.userPindah.length + p.userDigabung.length;
  return (
    <div className="mt-2 rounded-md border border-amber-200 bg-white p-2.5 text-meta leading-relaxed text-tinta">
      <p>
        Ikut pindah ke <strong>{p.ke}</strong>: <span className="tabular-nums">{p.lamaran}</span> lamaran ·{' '}
        <span className="tabular-nums">{p.sesi}</span> kandidat ·{' '}
        <span className="tabular-nums">{p.prescreening}</span> catatan prescreening ·{' '}
        <span className="tabular-nums">{user}</span> user peminta ·{' '}
        <span className="tabular-nums">{p.tautanHasil}</span> tautan hasil
        {p.templatePindah > 0 && <> · {p.templatePindah} template</>}.
      </p>
      {p.userDigabung.length > 0 && (
        <p className="mt-1">
          Sudah ada di tujuan (alamat sama) — digabung jadi satu baris, izin “ikut interview” &amp; “terima hasil”
          diambil yang paling luas: {p.userDigabung.join(', ')}.
        </p>
      )}
      {p.templateDibuang > 0 && (
        <p className="mt-1 text-amber-900">
          {p.templateDibuang} template lowongan asal <strong>dibuang</strong> — lowongan tujuan sudah punya template
          jenis yang sama, dan itu yang dipakai.
        </p>
      )}
      {p.halangan && <p className="mt-1 font-medium text-rose-700">{p.halangan}</p>}
    </div>
  );
}

/** Satu baris di kotak ringkasan kartu: label kiri, isi kanan. */
function BarisRingkas({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-2.5 py-0.5">
      <span className="shrink-0 text-tinta-redup">{label}</span>
      <span className="min-w-0 text-right text-tinta">{children}</span>
    </div>
  );
}
