'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  JENJANG_JABATAN,
  LABEL_STATUS_LOWONGAN,
  namaLowongan,
  type StatusLowongan,
} from '@/lib/lowongan';
import { IconCari, IconLowongan } from '../_ui/Icons';
import Modal, { KakiModal, KepalaModal } from '../_ui/Modal';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_KARTU } from '../_ui/Kartu';
import { KELAS_ISIAN, KELAS_LABEL, KELAS_TAUTAN } from '../_ui/Isian';
import { UserLowongan, type UserLowonganBaris } from './UserLowongan';
import { bacaTautanSow } from '@/lib/sow';

export type BarisLowongan = {
  id: string;
  nama: string;
  aktif: boolean;
  lamaran: number;
  sesi: number;
  jabatan: string | null;
  posisi: string | null;
  /** Bentuk `YYYY-MM-DD`, siap dipakai `<input type="date">`. */
  openAt: string | null;
  closeAt: string | null;
  kuota: number | null;
  /** Tautan SoW Google Docs — masuk ke pesan prescreening WA lewat `{{sow}}`. */
  sowUrl: string | null;
  status: StatusLowongan;
  paket: { kode: string; nama: string; aktif: boolean }[];
  /** Orang yang berhak menerima hasil tes kandidat lowongan ini. */
  users: UserLowonganBaris[];

  // ----------------------------------------------------------------
  // Hasil pemetaan — BACA-SAJA di halaman ini sejak 26 Agustus 2026.
  //
  // Yang mengubahnya tab "Pemetaan lowongan" di Dokumen & Form. Ketiganya tetap
  // dibaca di sini supaya kartu lowongan bisa menjawab "sudah siap dikirimi
  // pelamar atau belum" tanpa berpindah halaman.
  // ----------------------------------------------------------------

  /** Akar naskah yang dipakai, atau null kalau belum dipilih. */
  naskahId: string | null;
  /** Judul naskah yang berlaku sekarang — dibaca, bukan disimpan di sini. */
  naskahJudul: string | null;
  /** Naskahnya sudah punya versi terbit. Kalau tidak, tautan akan ditolak. */
  naskahSiap: boolean;
  /** Paket form, urut sesuai urutan tampil di halaman kandidat. */
  paketForm: { akarId: string; judul: string; siap: boolean }[];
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

type RincianDraft = {
  jabatan: string;
  posisi: string;
  openAt: string;
  closeAt: string;
  kuota: string;
  sowUrl: string;
};

function draftDari(b: BarisLowongan): RincianDraft {
  return {
    jabatan: b.jabatan ?? '',
    posisi: b.posisi ?? '',
    openAt: b.openAt ?? '',
    closeAt: b.closeAt ?? '',
    kuota: b.kuota === null ? '' : String(b.kuota),
    sowUrl: b.sowUrl ?? '',
  };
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
  kuota: string;
  openAt: string;
  closeAt: string;
};

const FORM_KOSONG: FormBaru = {
  jabatan: '',
  posisi: '',
  kuota: '',
  openAt: '',
  closeAt: '',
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
  belumDipetakan,
  admin,
}: {
  baris: BarisLowongan[];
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
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [rinciId, setRinciId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RincianDraft | null>(null);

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
    const dibuat = out.posisi as { id?: string } | undefined;
    const id = typeof dibuat?.id === 'string' ? dibuat.id : null;
    const adaRincian = form.openAt !== '' || form.closeAt !== '' || kuota !== null;

    if (id && adaRincian) {
      const rinci = await panggil(
        `/api/hrd/lowongan/${id}`,
        {
          method: 'POST',
          body: JSON.stringify({
            action: 'RINCI',
            jabatan: form.jabatan.trim(),
            posisi: form.posisi.trim(),
            openAt: form.openAt || null,
            closeAt: form.closeAt || null,
            kuota,
          }),
        },
        'tambah-rinci',
      );
      if (!rinci) {
        setError(
          `Lowongan “${namaBaru}” sudah dibuat, tetapi masa buka dan jumlah yang dicari belum ` +
            'tersimpan. Perbaiki lewat tombol Rincian di kartunya.',
        );
        setForm(FORM_KOSONG);
        return;
      }
    }

    setKabar(`Lowongan “${namaBaru}” dibuka.`);
    setForm(FORM_KOSONG);
  }

  async function simpanRincian(b: BarisLowongan) {
    if (!draft) return;

    const kuota = bacaKuota(draft.kuota);
    if (kuota === 'salah') {
      setError('Jumlah yang dicari harus bilangan bulat antara 1 dan 999.');
      return;
    }
    // Aturan yang sama dengan server — supaya yang salah tempel terbaca
    // sebelum tombolnya ditekan. Server tetap membacanya ulang.
    const sow = bacaTautanSow(draft.sowUrl);
    if (!sow.ok) {
      setError(sow.alasan);
      return;
    }

    const out = await panggil(
      `/api/hrd/lowongan/${b.id}`,
      {
        method: 'POST',
        body: JSON.stringify({
          action: 'RINCI',
          jabatan: draft.jabatan.trim() || null,
          posisi: draft.posisi.trim() || null,
          openAt: draft.openAt || null,
          closeAt: draft.closeAt || null,
          kuota,
          sowUrl: sow.nilai,
        }),
      },
      `rinci-${b.id}`,
    );
    if (!out) return;

    setRinciId(null);
    setKabar(`Rincian “${b.nama}” tersimpan.`);
  }

  const dirinci = rinciId === null ? null : baris.find((b) => b.id === rinciId) ?? null;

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
              Menampilkan {tersaring.length} dari {baris.length}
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
              {tersaring.map((b) => (
                <KartuLowongan
                  key={b.id}
                  b={b}
                  admin={admin}
                  banyakBaris={baris.length > 1}
                  busy={busy}
                  sedangGabung={gabungId === b.id}
                  gabungKe={gabungKe}
                  setGabungKe={setGabungKe}
                  sedangHapus={hapusId === b.id}
                  daftarLain={baris.filter((o) => o.id !== b.id)}
                  onRinci={() => {
                    setRinciId(b.id);
                    setDraft(draftDari(b));
                    setGabungId(null);
                    setHapusId(null);
                  }}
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
                      setGabungId(null);
                      setKabar(
                        `“${out.dari}” digabungkan ke “${out.ke}” — ${out.lamaran} lamaran dan ${out.sesi} kandidat dipindahkan.`,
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
              ))}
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
              menyusun nama lowongannya. Masa buka dan jumlah yang dicari boleh menyusul lewat
              tombol Rincian.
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

            <button
              onClick={bukaLowongan}
              disabled={namaBaru === null || busy === 'tambah' || busy === 'tambah-rinci'}
              className={`w-full ${tombolUtama}`}
            >
              {busy === 'tambah' || busy === 'tambah-rinci' ? 'Menyimpan…' : '+ Buka lowongan'}
            </button>
          </div>

          <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-meta leading-relaxed text-tinta-redup">
            SoW, prescreening, form, dan paket tesnya dipilih di{' '}
            <Link href="/hrd/pengaturan-lowongan?tab=dokumen" className={KELAS_TAUTAN}>
              tab Dokumen
            </Link>
            {' '}→ <strong>Pemetaan lowongan</strong>. Selama naskahnya belum dipilih, tautan
            screening untuk lowongan ini <strong>akan ditolak</strong>.
          </p>
        </div>
      </div>

      {/* Daftar usulan jenjang, bukan daftar tertutup — jenjang di luar kelima
          ini tetap boleh diketik. Ditaruh sekali di sini supaya formulir baru
          dan jendela rincian sama-sama memakainya. */}
      <datalist id="daftar-jenjang">
        {JENJANG_JABATAN.map((j) => (
          <option key={j} value={j} />
        ))}
      </datalist>

      {dirinci && draft && (
        /**
         * `tinggiTetap` — jendela ini SUDAH melampaui tinggi layar sejak daftar
         * user ditambahkan, dan tanpa ini bagian bawahnya benar-benar tidak
         * bisa dicapai: kartunya tumbuh melewati viewport sementara pembungkus
         * flex-nya memotong ujungnya. Yang hilang tombol "Tambah user" —
         * jadi fiturnya ada tapi tidak bisa dipakai, tanpa satu pun error.
         */
        <Modal tutup={() => setRinciId(null)} label={`Rincian ${dirinci.nama}`} tinggiTetap>
          {/* Satu bidang bergulir untuk KEDUA bagian. Kalau masing-masing
              bergulir sendiri, bidang yang pendek menyisakan ruang kosong
              sepanjang bidang yang panjang — dan di jendela setinggi layar itu
              berarti separuh layar kosong. */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <EditorRincian
              lowongan={dirinci}
              draft={draft}
              ubahDraft={(bagian) => setDraft((d) => (d ? { ...d, ...bagian } : d))}
              menyimpan={busy?.startsWith('rinci-') ?? false}
              onSimpan={() => simpanRincian(dirinci)}
              onBatal={() => setRinciId(null)}
            />

            {/* Daftar user DI BAWAH editor rinciannya, dan disimpan TERPISAH.
                Dipisah dengan sengaja: menambah satu user tidak boleh menuntut
                HRD menekan "Simpan rincian" — dan sebaliknya, membatalkan
                suntingan tanggal tidak boleh ikut membuang user yang barusan
                ditambahkan.

                Garis pemisahnya TEBAL (`border-t-4`), bukan garis tipis biasa:
                tepat di atasnya ada tombol "Simpan rincian", dan tanpa pemisah
                yang tegas bagian ini terbaca seperti ekor formulir yang sama —
                lalu HRD menekan Simpan dan mengira usernya ikut tersimpan. */}
            <div className="border-t-4 border-zinc-100 px-6 py-5">
              <UserLowongan lowonganId={dirinci.id} users={dirinci.users} />
            </div>
          </div>
        </Modal>
      )}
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
  sedangHapus,
  daftarLain,
  onRinci,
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
  sedangHapus: boolean;
  daftarLain: BarisLowongan[];
  onRinci: () => void;
  onToggleAktif: () => void;
  onMulaiGabung: () => void;
  onBatalGabung: () => void;
  onGabung: () => void;
  onMulaiHapus: () => void;
  onBatalHapus: () => void;
  onHapus: () => void;
}) {
  // Lowongan tanpa naskah SIAP (28 Agustus 2026) — tautannya tetap terbit.
  // Yang belum siap hanya naskah yang dipilih tapi belum punya versi terbit:
  // itu pekerjaan setengah jadi, bukan pilihan.
  const siap = b.naskahId === null || b.naskahSiap;
  const terpakai = b.lamaran + b.sesi;

  return (
    <div
      className={`flex flex-col justify-between gap-4 rounded-xl border bg-white p-5 transition ${
        b.aktif ? 'border-zinc-200' : 'border-zinc-200/60 opacity-75'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap gap-1">
              <span
                className={`rounded-full border px-2 py-0.5 text-label font-semibold ${WARNA_STATUS[b.status]}`}
              >
                {LABEL_STATUS_LOWONGAN[b.status]}
              </span>
              {b.jabatan && (
                <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-600">
                  {b.jabatan}
                </span>
              )}
            </div>

            {/* Namanya tidak bisa disunting di sini lagi (31 Agustus 2026) — ia
                dihitung dari jenjang + posisi, dan diubah lewat tombol Rincian.
                Kotak ketik di sini akan tertimpa sendiri begitu rinciannya
                disimpan berikutnya, tanpa ada yang menyebutkan kenapa. */}
            <h3 className="pt-0.5 text-dasar font-semibold leading-snug text-tinta">{b.nama}</h3>

            <p className="text-meta text-tinta-redup">
              {b.posisi ? `Posisi: ${b.posisi}` : 'Posisi belum dirinci'}
            </p>
          </div>

          {/* Saklar buka/tutup ditaruh di pojok, bentuknya saklar sungguhan —
              inilah tindakan yang paling sering dipakai pada satu lowongan, dan
              pada bentuk tabel ia tenggelam di antara lima tombol seukuran. */}
          <button
            onClick={onToggleAktif}
            disabled={busy === `aktif-${b.id}`}
            aria-pressed={b.aktif}
            title={b.aktif ? 'Tutup lowongan' : 'Buka lagi'}
            className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${
              b.aktif ? 'bg-brand-600' : 'bg-zinc-300'
            }`}
          >
            <span className="sr-only">{b.aktif ? 'Tutup lowongan' : 'Buka lagi'}</span>
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                b.aktif ? 'left-[1.375rem]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        <dl className="space-y-1 text-meta text-tinta-redup">
          <div className="flex justify-between gap-2">
            <dt>Masa buka</dt>
            <dd className="text-right font-semibold text-tinta">
              {b.openAt || b.closeAt
                ? `${tanggalTampil(b.openAt)} – ${tanggalTampil(b.closeAt)}`
                : 'tanpa batas'}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Dicari</dt>
            <dd className="text-right font-semibold tabular-nums text-tinta">
              {b.kuota === null ? '—' : `${b.kuota} orang`}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>SoW</dt>
            <dd className="min-w-0 truncate text-right font-semibold text-tinta">
              {b.sowUrl ? (
                <a href={b.sowUrl} target="_blank" rel="noopener noreferrer" className={KELAS_TAUTAN} title={b.sowUrl}>
                  Buka dokumen
                </a>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Lamaran · kandidat</dt>
            <dd className="text-right font-semibold tabular-nums text-tinta">
              {b.lamaran} · {b.sesi}
            </dd>
          </div>
        </dl>

        {/* Ringkasan pemetaan — BACA-SAJA. Yang mengubahnya halaman Dokumen &
            Form; ketiganya menjawab satu pertanyaan yang sama, jadi satu kotak. */}
        <div
          className={`space-y-0.5 rounded-lg border px-2.5 py-2 text-meta leading-relaxed ${
            siap ? 'border-zinc-200 bg-zinc-50 text-zinc-600' : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <p className="font-bold">
            {b.naskahId === null ? (
              <>Naskah: tidak dipakai</>
            ) : (
              <>
                Naskah: {b.naskahJudul ?? '(tanpa judul)'}
                {!b.naskahSiap && ' ⚠ belum terbit'}
              </>
            )}
          </p>
          <p className={siap ? 'text-zinc-400' : undefined}>
            Form:{' '}
            {b.paketForm.length === 0
              ? 'tidak ada'
              : b.paketForm.map((f) => f.judul + (f.siap ? '' : ' ⚠')).join(' · ')}
          </p>
          <p className={siap ? 'text-zinc-400' : undefined}>
            Tes:{' '}
            {b.paket.length === 0
              ? 'belum diatur'
              : b.paket.map((p) => p.nama + (p.aktif ? '' : ' ⚠')).join(' · ')}
          </p>
          <Link
            href="/hrd/pengaturan-lowongan?tab=dokumen"
            className={`inline-block pt-0.5 ${KELAS_TAUTAN}`}
          >
            Atur di tab Dokumen →
          </Link>
        </div>
      </div>

      <div className="space-y-2 border-t border-zinc-100 pt-3">
        <div className="flex flex-wrap gap-1.5">
          <button onClick={onRinci} className={tombolKecil}>
            Rincian
          </button>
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
              Seluruh lamaran dan kandidat <strong>{b.nama}</strong> dipindahkan ke lowongan yang
              dipilih, lalu <strong>{b.nama}</strong> dihapus.{' '}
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
                disabled={!gabungKe || busy === `gabung-${b.id}`}
                className={kelasTombol('bahaya')}
              >
                {busy === `gabung-${b.id}` ? 'Menggabungkan…' : 'Gabungkan'}
              </button>
              <button onClick={onBatalGabung} className={`${tombolKecil} bg-white`}>
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Editor rincian satu lowongan, sebagai jendela mengambang.
 *
 * Dulu panel di bawah tabel. Pada kisi kartu, panel di bawah berarti kartu yang
 * sedang disunting bisa berada di luar layar — dan yang mengetik tidak punya
 * cara memastikan sedang menyunting lowongan yang mana. Jendelanya menyebutkan
 * namanya di kepala.
 */
function EditorRincian({
  lowongan,
  draft,
  ubahDraft,
  menyimpan,
  onSimpan,
  onBatal,
}: {
  lowongan: BarisLowongan;
  draft: RincianDraft;
  ubahDraft: (bagian: Partial<RincianDraft>) => void;
  menyimpan: boolean;
  onSimpan: () => void;
  onBatal: () => void;
}) {
  return (
    <div>
      <KepalaModal        judul={`Rincian — ${lowongan.nama}`}        keterangan="Tersimpan saat ditekan Simpan. Semua isian boleh dikosongkan."        tutup={onBatal}      />

      <div className="space-y-4 px-6 py-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelIsian} htmlFor={`jabatan-${lowongan.id}`}>
              Jenjang jabatan
            </label>
            <input
              id={`jabatan-${lowongan.id}`}
              list="daftar-jenjang"
              value={draft.jabatan}
              onChange={(e) => ubahDraft({ jabatan: e.target.value })}
              placeholder="Staff"
              maxLength={80}
              className={`mt-1 ${kotakIsian}`}
            />
          </div>

          <div>
            <label className={labelIsian} htmlFor={`posisi-${lowongan.id}`}>
              Posisi
            </label>
            <input
              id={`posisi-${lowongan.id}`}
              value={draft.posisi}
              onChange={(e) => ubahDraft({ posisi: e.target.value })}
              placeholder="Data Analyst"
              maxLength={120}
              className={`mt-1 ${kotakIsian}`}
            />
          </div>
        </div>

        <p className="text-meta leading-relaxed text-tinta-redup">
          Nama lowongan <strong>{lowongan.nama}</strong> tidak ikut berubah. Ia jangkar seluruh
          lamaran yang sudah tercatat — yang dirinci di sini adalah pecahannya, supaya bisa
          ditampilkan sebagai daftar pilihan di form screening.
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className={labelIsian} htmlFor={`buka-${lowongan.id}`}>
              Tanggal buka
            </label>
            <input
              id={`buka-${lowongan.id}`}
              type="date"
              value={draft.openAt}
              onChange={(e) => ubahDraft({ openAt: e.target.value })}
              className={`mt-1 ${kotakIsian}`}
            />
          </div>
          <div>
            <label className={labelIsian} htmlFor={`tutup-${lowongan.id}`}>
              Tanggal tutup
            </label>
            <input
              id={`tutup-${lowongan.id}`}
              type="date"
              value={draft.closeAt}
              onChange={(e) => ubahDraft({ closeAt: e.target.value })}
              className={`mt-1 ${kotakIsian}`}
            />
          </div>
          <div>
            <label className={labelIsian} htmlFor={`kuota-${lowongan.id}`}>
              Dicari
            </label>
            <input
              id={`kuota-${lowongan.id}`}
              type="number"
              min={1}
              max={999}
              value={draft.kuota}
              onChange={(e) => ubahDraft({ kuota: e.target.value })}
              placeholder="—"
              className={`mt-1 ${kotakIsian} tabular-nums`}
            />
          </div>
        </div>

        <p className="text-meta leading-relaxed text-tinta-redup">
          Tanggal tutup <strong>termasuk hari itu sendiri</strong> — lowongan yang ditutup 20
          Agustus masih menerima lamaran sepanjang tanggal 20, menurut waktu Indonesia Barat.
          Dikosongkan berarti tanpa batas.
        </p>

        {/* Tautan SoW (20 Oktober 2026, mockup PL-Rincian). Disimpan di sini,
            bukan diketik di template: satu SoW dipakai semua pesan
            prescreening lowongan ini. */}
        <div>
          <label className={labelIsian} htmlFor={`sow-${lowongan.id}`}>
            Tautan SoW (Google Docs)
          </label>
          <input
            id={`sow-${lowongan.id}`}
            type="url"
            inputMode="url"
            value={draft.sowUrl}
            onChange={(e) => ubahDraft({ sowUrl: e.target.value })}
            placeholder="https://docs.google.com/document/d/…"
            className={`mt-1 ${kotakIsian}`}
          />
          <p className="mt-1 text-meta leading-relaxed text-tinta-redup">
            Masuk ke pesan prescreening WhatsApp lewat penanda <code>{'{{sow}}'}</code>. Pastikan
            aksesnya “Siapa saja yang memiliki link”. Kosong = lowongan ini tidak memakai SoW.
          </p>
        </div>

        <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-meta leading-relaxed text-tinta-redup">
          SoW, prescreening, form, dan paket tes lowongan ini diatur di{' '}
          <Link href="/hrd/pengaturan-lowongan?tab=dokumen" className={KELAS_TAUTAN}>
            tab Dokumen
          </Link>
          {' '}→ <strong>Pemetaan lowongan</strong> — di sana pustakanya ada di layar yang sama, jadi
          naskah yang baru diterbitkan bisa langsung dipasang.
        </p>
      </div>

      <KakiModal>
        <button onClick={onBatal} className={tombolKecil}>
          Batal
        </button>
        <button onClick={onSimpan} disabled={menyimpan} className={tombolUtama}>
          {menyimpan ? 'Menyimpan…' : 'Simpan rincian'}
        </button>
      </KakiModal>
    </div>
  );
}
