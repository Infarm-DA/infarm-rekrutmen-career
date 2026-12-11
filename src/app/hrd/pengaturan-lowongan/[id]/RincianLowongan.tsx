'use client';

import { tombolJendelaKecil } from '@/app/hrd/_ui/PolaJendela';
import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { useEffect, useMemo, useRef, useState } from 'react';
import { namaUntukKandidat, sebutanTesHrd } from '@/lib/nama-tes';
import { JENJANG_JABATAN, bacaAnggaran, namaLowongan } from '@/lib/lowongan';
import { bacaTautanSow } from '@/lib/sow';
import { adalahJudul } from '@/lib/screening';
import { memakaiPrescreening, perjalananLowongan, tujuanSetelahLolosCv, type PaketTahap } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import {
  halanganPrescreeningWa,
  memakaiPertanyaan,
  memakaiSow,
} from '@/lib/template-kiriman';
import type { DepartemenPilihan } from '@/lib/departemen';
import { kelasTombol } from '../../_ui/Tombol';
import Modal from '../../_ui/Modal';
import { KELAS_KARTU } from '../../_ui/Kartu';
import { KELAS_ISIAN, KELAS_LABEL, KELAS_TAUTAN } from '../../_ui/Isian';
import { SaklarSegmen } from '../../_ui/SaklarSegmen';
import { useTahanKeluar } from '../../_ui/useTahanKeluar';
import { useSiap } from '@/app/_ui/useSiap';
import { PilihDepartemen } from '../../lowongan/PilihDepartemen';
import { UserLowongan, type UserLowonganBaris } from '../../lowongan/UserLowongan';
import type { PilihanDokumen, PilihanTest } from '../../screening/pustaka-dokumen';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { pesanKunciPaket } from '@/lib/kunci-paket';
import { MIN_ALASAN_BUKA, periksaAlasanBuka } from '@/lib/sesi-buka';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/** Satu lowongan seperti yang tersimpan sekarang. */
export type LowonganRinci = {
  id: string;
  nama: string;
  jabatan: string | null;
  posisi: string | null;
  departemenId: string | null;
  /** `YYYY-MM-DD`, siap untuk `<IsianTanggal>`. */
  openAt: string | null;
  closeAt: string | null;
  kuota: number | null;
  anggaranMin: number | null;
  anggaranMax: number | null;
  sowUrl: string | null;
  naskahId: string | null;
  formIds: string[];
  ujianIds: string[];
  prescreeningIds: string[];
  testCodes: string[];
  modePrescreening: 'WHATSAPP' | 'APLIKASI';
  /** Isi template prescreening WhatsApp lowongan ini; null = belum ada. */
  templatePrescreeningWa: string | null;
};

type Draf = {
  jabatan: string;
  posisi: string;
  departemenId: string;
  openAt: string;
  closeAt: string;
  kuota: string;
  anggaranMin: string;
  anggaranMax: string;
  sowUrl: string;
  naskahId: string;
  formIds: string[];
  ujianIds: string[];
  prescreeningIds: string[];
  testCodes: string[];
  modePrescreening: 'WHATSAPP' | 'APLIKASI';
};

function drafDari(l: LowonganRinci): Draf {
  const rp = (n: number | null) => (n === null ? '' : n.toLocaleString('id-ID'));
  return {
    jabatan: l.jabatan ?? '',
    posisi: l.posisi ?? '',
    departemenId: l.departemenId ?? '',
    openAt: l.openAt ?? '',
    closeAt: l.closeAt ?? '',
    kuota: l.kuota === null ? '' : String(l.kuota),
    anggaranMin: rp(l.anggaranMin),
    anggaranMax: rp(l.anggaranMax),
    sowUrl: l.sowUrl ?? '',
    naskahId: l.naskahId ?? '',
    formIds: l.formIds,
    ujianIds: l.ujianIds,
    prescreeningIds: l.prescreeningIds,
    testCodes: l.testCodes,
    modePrescreening: l.modePrescreening,
  };
}

const sama = (a: string[], b: string[]) => a.join('|') === b.join('|');

// Kelas dari komponen bersama (mockup Oktober 2026), diberi nama setempat.
const kartu = `${KELAS_KARTU} p-5`;
const kotakIsian = `${KELAS_ISIAN} w-full`;
const labelIsian = `block ${KELAS_LABEL}`;
const judulKartu = 'text-dasar font-bold text-tinta';
const catatan = 'mt-1 text-meta leading-relaxed text-tinta-redup';
const kotakAmber =
  'mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-meta leading-relaxed text-amber-900';
// Peringatan yang tidak menahan apa pun: baris amber tanpa kotak, supaya satu
// kartu cuma punya satu kotak berwarna.
const barisAmber = 'mt-2 text-meta leading-relaxed text-amber-800';
const kotakKosong =
  'mt-2 rounded-lg border border-dashed border-zinc-200 px-3 py-5 text-center text-meta text-tinta-redup';
// Tombol geser urutan (↑ ↓) sengaja lebih kecil dari tombol `kecil`: ia berderet
// di setiap baris pilihan, dan ukuran baku membuat barisnya dua kali lebih tinggi.
const geserKecil =
  'rounded-lg border border-zinc-300 bg-white px-1.5 py-0.5 text-label text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-30';

/**
 * Halaman Rincian satu lowongan (Tahap H2, 23 Oktober 2026, mockup `PL-Rincian`).
 *
 * Menggantikan DUA tempat sekaligus: jendela Rincian lowongan (jenjang, posisi,
 * masa buka, dicari, tautan SoW) dan tab "Pemetaan lowongan" di Dokumen (mode
 * prescreening, SoW pustaka, paket psikotes, tes teknis, formulir data diri).
 * Satu lowongan diatur di satu layar, dan kartu "Perjalanan pelamar" di kanan
 * menjawab pertanyaan yang memang ditanyakan orang di sini: "kalau saya simpan,
 * pelamarnya melewati apa saja?"
 *
 * **TIDAK ADA JALAN TULIS BARU.** "Simpan perubahan" memanggil tiga tindakan
 * route lowongan yang sudah ada, berurutan dan hanya yang berubah: `RINCI`,
 * lalu `PAKET`, lalu `SCREENING`. Dipisah dengan alasan lama: paket tes bisa
 * ditolak sendiri, dan penolakan itu tidak boleh ikut membuang rincian yang
 * sudah benar. Kalau langkah ke-n gagal, yang sebelumnya sudah tersimpan — dan
 * kabarnya menyebut langkah mana yang tertahan.
 *
 * `naskahId` dan `formIds` SELALU ikut di `SCREENING`, walau tidak disentuh:
 * `simpanPaketScreening()` menulis ulang paketnya, jadi yang tidak disebut di
 * sana dikosongkan.
 *
 * User peminta TIDAK ikut draf: tiap centangnya tersimpan langsung (lihat
 * `UserLowongan`), karena ia pengaturan orangnya, bukan pemetaan lowongan.
 */
export default function RincianLowongan({
  penerimaLink,
  admin,
  sesiBerjalan,
  tanpaJejak,
  diubahPada,
  lowongan,
  users,
  departemen,
  pilihanNaskah,
  pilihanForm,
  pilihanUjian,
  pilihanPrescreening,
  pilihanTest,
}: {
  /**
   * Kandidat yang sudah menerima link lowongan ini — `jumlahPenerimaLink()`. > 0 =
   * paket psikotes & tes teknis TERKUNCI (9i keputusan C); yang dijaga route-nya.
   */
  penerimaLink: number;
  /** Peran dari guard (database) — jalan darurat membuka kunci hanya untuk admin. */
  admin: boolean;
  /** Kandidat yang linknya sudah terbit dan tesnya belum selesai — `sesiBerjalanLowongan()`. */
  sesiBerjalan: { jumlah: number; nama: string[] };
  /** Kandidat Lolos CV tanpa jejak — `lolosCvTanpaJejak()` (P15). */
  tanpaJejak: { jumlah: number; nama: string[] };
  /** `positions.updated_at` saat halaman dibuka — penjaga dua HRD. */
  diubahPada: string;
  lowongan: LowonganRinci;
  users: UserLowonganBaris[];
  departemen: DepartemenPilihan[];
  pilihanNaskah: PilihanDokumen[];
  pilihanForm: PilihanDokumen[];
  pilihanUjian: PilihanDokumen[];
  pilihanPrescreening: PilihanDokumen[];
  pilihanTest: PilihanTest[];
}) {
  const router = useRouter();
  // Disusun ulang hanya kalau ISI yang tersimpan berubah (sesudah Simpan),
  // bukan tiap kali halaman disegarkan — centang user peminta juga memanggil
  // `router.refresh()`, dan draf yang sedang diketik tidak boleh hilang karenanya.
  const kunciAwal = JSON.stringify(lowongan);
  const awal = useMemo(() => drafDari(lowongan), [kunciAwal]);
  const [draf, setDraf] = useState<Draf>(awal);
  useEffect(() => setDraf(awal), [awal]);
  // `updated_at` yang dipegang halaman ini. Setiap langkah simpan membawanya,
  // dan server mengembalikan nilai barunya — langkah berikutnya (dan simpanan
  // ulang sesudah gagal) memakai yang terbaru, bukan yang dibaca saat dibuka.
  const jaga = useRef(diubahPada);
  useEffect(() => {
    jaga.current = diubahPada;
  }, [diubahPada]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);
  const siap = useSiap();
  // Jalan darurat admin (9i C5): membuka kunci untuk SATU simpanan. Sesudah
  // tersimpan halaman disegarkan dan kuncinya dihitung ulang dari data.
  const [darurat, setDarurat] = useState(false);
  const [alasanDarurat, setAlasanDarurat] = useState('');
  const terkunci = penerimaLink > 0 && !darurat;

  const berubahRinci =
    draf.jabatan !== awal.jabatan ||
    draf.posisi !== awal.posisi ||
    draf.departemenId !== awal.departemenId ||
    draf.openAt !== awal.openAt ||
    draf.closeAt !== awal.closeAt ||
    draf.kuota !== awal.kuota ||
    draf.anggaranMin !== awal.anggaranMin ||
    draf.anggaranMax !== awal.anggaranMax ||
    draf.sowUrl !== awal.sowUrl;
  const berubahPaket = !sama(draf.testCodes, awal.testCodes);
  const berubahScreening =
    draf.naskahId !== awal.naskahId ||
    draf.modePrescreening !== awal.modePrescreening ||
    !sama(draf.formIds, awal.formIds) ||
    !sama(draf.ujianIds, awal.ujianIds) ||
    !sama(draf.prescreeningIds, awal.prescreeningIds);
  const berubah = berubahRinci || berubahPaket || berubahScreening;

  useTahanKeluar(
    berubah && !busy,
    'Perubahan Rincian lowongan belum disimpan. Tinggalkan halaman ini?',
  );

  function ubah(bagian: Partial<Draf>) {
    setDraf((d) => ({ ...d, ...bagian }));
    setKabar(null);
  }

  function geser<T>(daftar: T[], dari: number, ke: number): T[] {
    if (ke < 0 || ke >= daftar.length) return daftar;
    const salinan = [...daftar];
    const [diambil] = salinan.splice(dari, 1);
    salinan.splice(ke, 0, diambil);
    return salinan;
  }

  // --- Bacaan isian, aturan yang SAMA dengan server ---
  const sow = bacaTautanSow(draf.sowUrl);
  const anggaran = bacaAnggaran(draf.anggaranMin, draf.anggaranMax);
  const kuota = draf.kuota.trim() === '' ? null : Number(draf.kuota);
  const kuotaSalah = kuota !== null && !(Number.isInteger(kuota) && kuota >= 1 && kuota <= 999);
  const namaBaru = namaLowongan(draf.jabatan, draf.posisi);
  const gantiNama = namaBaru !== null && namaBaru !== lowongan.nama;

  // --- Prescreening WhatsApp ---
  const lewatWa = draf.modePrescreening === 'WHATSAPP';
  const template = lowongan.templatePrescreeningWa;
  const adaTemplate = template !== null && template.trim() !== '';
  const jumlahSoal = draf.prescreeningIds
    .flatMap((a) => pilihanPrescreening.find((p) => p.akarId === a)?.soalBerlaku ?? [])
    .filter((s) => !adalahJudul(s.bentuk)).length;
  // Pemeriksa yang SAMA dengan jendela kirim dan server — `halanganPrescreeningWa()`.
  const halanganWa = lewatWa && adaTemplate ? halanganPrescreeningWa({ isi: template, jumlahSoal }) : null;

  // --- Perjalanan pelamar, diturunkan dari DRAF ---
  const paket: PaketTahap = {
    prescreening: memakaiPrescreening({
      modePrescreening: draf.modePrescreening,
      adaTemplateWa: adaTemplate,
      adaFormPrescreening: draf.prescreeningIds.length > 0,
    }),
    modePrescreening: draf.modePrescreening,
    tes: draf.testCodes.length > 0,
    ujian: draf.ujianIds.length > 0,
  };
  const langkah = perjalananLowongan(paket, new Date());
  /**
   * P15 (24 Oktober 2026): tujuan kandidat Lolos CV tanpa jejak menurut
   * pemetaan yang TERSIMPAN vs DRAF — aturan tab yang sama
   * (`tujuanSetelahLolosCv()`). Berbeda = mereka berpindah tab begitu
   * disimpan, dan itu disebut sebelum Simpan.
   */
  const paketAwal: PaketTahap = {
    prescreening: memakaiPrescreening({
      modePrescreening: awal.modePrescreening,
      adaTemplateWa: adaTemplate,
      adaFormPrescreening: awal.prescreeningIds.length > 0,
    }),
    modePrescreening: awal.modePrescreening,
    tes: awal.testCodes.length > 0,
    ujian: awal.ujianIds.length > 0,
  };
  const tujuanAwal = tujuanSetelahLolosCv(paketAwal, new Date());
  const tujuanBaru = tujuanSetelahLolosCv(paket, new Date());
  const pindahTanpaJejak = tujuanAwal !== tujuanBaru && tanpaJejak.jumlah > 0;
  const dipakai = (t: (typeof langkah)[number]['tahap']) => langkah.find((x) => x.tahap === t)?.dipakai;

  /**
   * Penegasan sebelum paket tes berubah (keputusan HRD 21 Oktober 2026).
   *
   * Paket tes dibekukan saat link dibuat, jadi perubahan ini hanya berlaku
   * untuk kandidat yang linknya BELUM terbit. Yang sudah terbit disebut
   * angka dan namanya — tanpa itu yang mengubah paket mengira kandidat yang
   * sedang mengerjakan ikut menerima tes barunya.
   */
  const [tanyaPaket, setTanyaPaket] = useState(false);

  async function simpan(sudahDitegaskan = false) {
    setError(null);
    setKabar(null);
    if (((berubahPaket && sesiBerjalan.jumlah > 0) || pindahTanpaJejak) && !sudahDitegaskan) {
      setTanyaPaket(true);
      return;
    }
    setTanyaPaket(false);
    if (kuotaSalah) {
      setError('Jumlah yang dicari harus bilangan bulat antara 1 dan 999.');
      return;
    }
    if (!sow.ok) {
      setError(sow.alasan);
      return;
    }
    if (!anggaran.ok) {
      setError(anggaran.alasan);
      return;
    }
    const paketTerkunciBerubah = penerimaLink > 0 && (berubahPaket || !sama(draf.ujianIds, awal.ujianIds));
    if (paketTerkunciBerubah) {
      const salahAlasan = darurat ? periksaAlasanBuka(alasanDarurat) : pesanKunciPaket(penerimaLink);
      if (salahAlasan) {
        setError(salahAlasan);
        return;
      }
    }
    const bawaDarurat = darurat && paketTerkunciBerubah ? { darurat: { alasan: alasanDarurat.trim() } } : {};

    setBusy(true);
    async function kirim(body: unknown): Promise<string | null> {
      const res = await fetchAtauGagal(`/api/hrd/lowongan/${lowongan.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string; diubahPada?: string | null };
      if (json.diubahPada) jaga.current = json.diubahPada;
      if (res.ok) return null;
      return json.message ?? PESAN_GAGAL_MENYIMPAN;
    }

    const tersimpan: string[] = [];
    const langkahSimpan: { nama: string; jalan: boolean; body: () => unknown }[] = [
      {
        nama: 'informasi lowongan',
        jalan: berubahRinci,
        body: () => ({
          action: 'RINCI',
          jabatan: draf.jabatan.trim() || null,
          posisi: draf.posisi.trim() || null,
          openAt: draf.openAt || null,
          closeAt: draf.closeAt || null,
          kuota,
          sowUrl: sow.ok ? sow.nilai : null,
          departemenId: draf.departemenId || null,
          anggaranMin: anggaran.ok ? anggaran.min : null,
          anggaranMax: anggaran.ok ? anggaran.max : null,
        }),
      },
      { nama: 'paket psikotes', jalan: berubahPaket, body: () => ({ action: 'PAKET', testCodes: draf.testCodes, ...bawaDarurat }) },
      {
        nama: 'prescreening, tes teknis & formulir',
        jalan: berubahScreening,
        body: () => ({
          action: 'SCREENING',
          naskahId: draf.naskahId || null,
          formIds: draf.formIds,
          ujianIds: draf.ujianIds,
          prescreeningIds: draf.prescreeningIds,
          modePrescreening: draf.modePrescreening,
          ...bawaDarurat,
        }),
      },
    ];

    // SETIAP langkah membawa `diubahPada` (wajib sejak 22 Oktober 2026): kalau
    // HRD lain sudah menyimpan lowongan ini sejak halaman dibuka, server
    // menolaknya (409) sebelum apa pun ditulis. Nilainya maju per langkah —
    // dikirim balik server, lihat `kirim()`.
    for (const l of langkahSimpan) {
      if (!l.jalan) continue;
      const body = l.body() as Record<string, unknown>;
      const gagal = await kirim({ ...body, diubahPada: jaga.current });
      if (gagal) {
        setBusy(false);
        setError(
          tersimpan.length > 0
            ? `${tersimpan.join(' dan ')} sudah tersimpan, tapi ${l.nama} gagal: ${gagal}`
            : gagal,
        );
        router.refresh();
        return;
      }
      tersimpan.push(l.nama.charAt(0).toUpperCase() + l.nama.slice(1));
    }

    setBusy(false);
    setDarurat(false);
    setAlasanDarurat('');
    setKabar(
      gantiNama
        ? `Tersimpan. Nama lowongan sekarang “${namaBaru}”. Email baru bersubjek “${lowongan.nama}” tidak cocok lagi ke lowongan ini.`
        : 'Perubahan tersimpan.',
    );
    router.refresh();
  }

  const naskahDipilih = pilihanNaskah.find((n) => n.akarId === draf.naskahId) ?? null;
  const userIkut = users.filter((u) => u.aktif && u.ikutInterview);
  const userTerima = users.filter(
    (u) => u.aktif && (u.terimaPrescreening || u.terimaPsikotes || u.terimaUjian),
  );
  // Pemegang tautan /u: penilai interview atau penerima hasil — keduanya membaca formulir data diri.
  const userPembaca = users.filter((u) => u.aktif && (u.ikutInterview || u.terimaPrescreening || u.terimaPsikotes || u.terimaUjian));
  const judulDari = (daftar: PilihanDokumen[], ids: string[]) =>
    ids.map((a) => daftar.find((x) => x.akarId === a)?.judul ?? '(terhapus)').join(', ');

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        {berubah && <span className="text-meta text-amber-800">Ada perubahan yang belum disimpan.</span>}
        <Link href="/hrd/pengaturan-lowongan?tab=lowongan" className={kelasTombol('sekunder', 'sedang')}>
          {berubah ? 'Batal' : 'Kembali'}
        </Link>
        <button
          type="button"
          onClick={() => void simpan()}
          disabled={busy || !berubah || !siap}
          aria-busy={!siap || busy}
          className={kelasTombol('utama', 'sedang')}
        >
          {!siap ? 'Memuat…' : busy ? 'Menyimpan…' : 'Simpan perubahan'}
        </button>
      </div>

      {tanyaPaket && (
        <Modal
          tutup={() => setTanyaPaket(false)}
          judul={berubahPaket && sesiBerjalan.jumlah > 0 ? 'Paket psikotes berubah' : 'Pemetaan lowongan berubah'}
          keterangan="Periksa siapa yang ikut terdampak sebelum menyimpan."
          keteranganKaki="Kandidat yang sudah dikirimi sesuatu tidak ikut berpindah."
          kaki={
            <>
              <button type="button" onClick={() => setTanyaPaket(false)} className={tombolJendelaKecil('sekunder')}>
                Batal
              </button>
              <button type="button" onClick={() => void simpan(true)} className={tombolJendelaKecil('utama')}>
                Simpan perubahan
              </button>
            </>
          }
        >
          {pindahTanpaJejak && (
            <div className="mb-4">
              <p className="text-isi leading-relaxed text-jendela-teks">
                <strong className="tabular-nums">{tanpaJejak.jumlah} kandidat</strong> di Lolos CV yang belum
                dikirimi apa pun akan <strong>pindah</strong> dari tab{' '}
                <strong>{tabLamaranLabel[tujuanAwal].text}</strong> ke{' '}
                <strong>{tabLamaranLabel[tujuanBaru].text}</strong>:
              </p>
              <ul className="mt-2 list-disc pl-5 text-isi text-jendela-teks">
                {tanpaJejak.nama.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
                {tanpaJejak.jumlah > tanpaJejak.nama.length && (
                  <li className="text-jendela-abu">dan {tanpaJejak.jumlah - tanpaJejak.nama.length} lainnya</li>
                )}
              </ul>
            </div>
          )}
          {berubahPaket && sesiBerjalan.jumlah > 0 && (
          <>
          <p className="text-isi leading-relaxed text-jendela-teks">
            <strong className="tabular-nums">{sesiBerjalan.jumlah} kandidat</strong> lowongan ini sudah
            menerima link psikotes dan belum selesai. Mereka <strong>tetap mengerjakan paket lama</strong>:
          </p>
          <ul className="mt-2 list-disc pl-5 text-isi text-jendela-teks">
            {sesiBerjalan.nama.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
            {sesiBerjalan.jumlah > sesiBerjalan.nama.length && (
              <li className="text-jendela-abu">
                dan {sesiBerjalan.jumlah - sesiBerjalan.nama.length} lainnya
              </li>
            )}
          </ul>
          <p className="mt-3 text-meta leading-relaxed text-jendela-abu">
            {/* T107 (17 November 2026): "Sesuaikan tes" sudah jadi "Ubah tes" — khusus
                admin, link tetap sama (LamaranList.tsx, 12 November 2026). */}
            Untuk paket baru, admin memakai <strong>Ubah tes</strong> di menu ⋯ tab Psikotes. Linknya
            tetap sama.
          </p>
          </>
          )}
        </Modal>
      )}

      {error && (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-meta font-semibold text-rose-700">
          {error}
        </p>
      )}
      {kabar && (
        <p className="mt-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-meta font-semibold text-brand-800">
          {kabar}
        </p>
      )}

      {/* Seluruh isian mati sampai halaman siap (17 November 2026, uji klik di HP
          lambat) — sama dengan formulir kandidat /t dan /s. Yang diketik sebelum
          siap terlihat di kotak tapi tidak masuk draf; tanggal yang dibaca
          IsianTanggal saat hidup pun ditimpa `setDraf(awal)` di atas, yang
          berjalan sesudahnya. Mengunci formulirnya menutup semua isian sekaligus,
          bukan hanya tanggal. */}
      <fieldset disabled={!siap} className="min-w-0">
      <div className="mt-4 grid grid-cols-1 items-start gap-[14px] lg:grid-cols-3">
        <div className="space-y-[14px] lg:col-span-2">
          {/* ===== Informasi lowongan ===== */}
          <section className={kartu}>
            <h2 className={judulKartu}>Informasi lowongan</h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={labelIsian} htmlFor="r-jabatan">
                  Jenjang
                </label>
                <input
                  id="r-jabatan"
                  list="daftar-jenjang-rincian"
                  value={draf.jabatan}
                  onChange={(e) => ubah({ jabatan: e.target.value })}
                  maxLength={80}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
              <div>
                <label className={labelIsian} htmlFor="r-posisi">
                  Posisi
                </label>
                <input
                  id="r-posisi"
                  value={draf.posisi}
                  onChange={(e) => ubah({ posisi: e.target.value })}
                  maxLength={120}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
              <div>
                <label className={labelIsian} htmlFor="r-departemen">
                  Departemen
                </label>
                <PilihDepartemen
                  id="r-departemen"
                  daftar={departemen}
                  nilai={draf.departemenId}
                  ubah={(id) => ubah({ departemenId: id })}
                />
              </div>
              <div>
                <label className={labelIsian} htmlFor="r-buka">
                  Dibuka
                </label>
                <IsianTanggal
                  id="r-buka"
                  value={draf.openAt}
                  onChange={(v) => ubah({ openAt: v })}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
              <div>
                <label className={labelIsian} htmlFor="r-tutup">
                  Ditutup
                </label>
                <IsianTanggal
                  id="r-tutup"
                  value={draf.closeAt}
                  onChange={(v) => ubah({ closeAt: v })}
                  className={`mt-1 ${kotakIsian}`}
                />
              </div>
              <div>
                <label className={labelIsian} htmlFor="r-kuota">
                  Jumlah dicari
                </label>
                <input
                  id="r-kuota"
                  type="number"
                  min={1}
                  max={999}
                  value={draf.kuota}
                  onChange={(e) => ubah({ kuota: e.target.value })}
                  placeholder="—"
                  className={`mt-1 ${kotakIsian} tabular-nums`}
                />
              </div>
            </div>

            <div className="mt-3">
              <p className={labelIsian}>Anggaran gaji (opsional · hanya terlihat HRD)</p>
              <div className="mt-1 grid grid-cols-2 gap-2 sm:max-w-md">
                <input
                  value={draf.anggaranMin}
                  onChange={(e) => ubah({ anggaranMin: e.target.value })}
                  placeholder="Rp min"
                  aria-label="Anggaran minimum"
                  inputMode="numeric"
                  className={`${kotakIsian} tabular-nums`}
                />
                <input
                  value={draf.anggaranMax}
                  onChange={(e) => ubah({ anggaranMax: e.target.value })}
                  placeholder="Rp maks"
                  aria-label="Anggaran maksimum"
                  inputMode="numeric"
                  className={`${kotakIsian} tabular-nums`}
                />
              </div>
              {!anggaran.ok && <p className="mt-1 text-meta text-amber-800">{anggaran.alasan}</p>}
            </div>

            {/* Nama hasil hitungan DIPERLIHATKAN — ia kunci pencocokan subjek
                email lamaran, dan menggantinya punya akibat nyata. */}
            <p className={`${catatan} mt-3`}>
              Nama lowongan: <strong className="text-tinta">{namaBaru ?? lowongan.nama}</strong>
              {gantiNama && (
                <span className="text-amber-800">
                  {' '}
                  (berubah dari “{lowongan.nama}”). Email baru bersubjek nama lama tidak cocok lagi.
                  Lamaran yang sudah masuk tidak terpengaruh.
                </span>
              )}
              {namaBaru === null && (
                <span> — jenjang atau posisi kosong, jadi nama lama dipertahankan.</span>
              )}
            </p>
          </section>

          {/* ===== User peminta ===== */}
          <section className={kartu}>
            <h2 className={judulKartu}>User peminta</h2>
            <p className={catatan}>
              Penerima hasil kandidat lewat link tanpa login. Yang ikut interview otomatis tercentang
              sebagai tamu.
            </p>
            <div className="mt-3">
              <UserLowongan lowonganId={lowongan.id} users={users} />
            </div>
          </section>

          {/* ===== Yang diterima pelamar ===== */}
          <section className={`${kartu} space-y-3`}>
            <h2 className={judulKartu}>Yang diterima pelamar</h2>

            {/* 1 · Prescreening */}
            <Langkah nomor={1} judul="Prescreening · tahap Lolos CV">
              <SaklarSegmen
                label="Cara mengirim prescreening"
                nilai={draf.modePrescreening}
                onPilih={(m) => ubah({ modePrescreening: m })}
                pilihan={[
                  { kunci: 'WHATSAPP', teks: 'Lewat WhatsApp, jawaban tidak disimpan' },
                  { kunci: 'APLIKASI', teks: 'Lewat aplikasi, jawaban tersimpan' },
                ]}
              />

              {lewatWa ? (
                <div className="mt-3">
                  {/* Template DITULIS di halaman Template pesan (keputusan HRD
                      20 Oktober 2026) — di sini hanya keadaannya. */}
                  {adaTemplate ? (
                    <p className={catatan}>
                      Template WA: <strong>khusus lowongan ini</strong>
                      {memakaiPertanyaan(template ?? '')
                        ? ` · memakai {{pertanyaan}} (${jumlahSoal} soal dari pustaka di bawah)`
                        : ' · soal ditulis langsung di pesan'}{' '}
                      ·{' '}
                      <Link href="/hrd/template-pesan?tab=prescreening" className={KELAS_TAUTAN}>
                        ubah di Template pesan
                      </Link>
                    </p>
                  ) : draf.prescreeningIds.length > 0 ? (
                    <p className={kotakAmber}>
                      <strong>Belum ada template, prescreening belum bisa dikirim.</strong>{' '}
                      Soal sudah dipasang, jadi pelamarnya tertahan di tab Lolos CV sampai template
                      ditulis.{' '}
                      <Link href="/hrd/template-pesan?tab=prescreening" className={KELAS_TAUTAN}>
                        Tulis di Template pesan
                      </Link>
                      .
                    </p>
                  ) : (
                    // Tanpa soal dan template, lowongan memang sah tanpa prescreening
                    // (keputusan HRD 20 Oktober 2026), jadi cukup baris abu.
                    <p className={catatan}>
                      Belum ada template. Tanpa soal dan template, pelamar melewati Lolos CV.{' '}
                      <Link href="/hrd/template-pesan?tab=prescreening" className={KELAS_TAUTAN}>
                        Tulis di Template pesan
                      </Link>
                      .
                    </p>
                  )}
                  {halanganWa && <p className={kotakAmber}>{halanganWa}</p>}
                  {adaTemplate && memakaiSow(template ?? '') && !(sow.ok && sow.nilai) && (
                    <p className={barisAmber}>
                      Template memakai <code>{'{{sow}}'}</code>, tapi link SoW di langkah 2 kosong,
                      jadi baris itu tidak ikut terkirim.
                    </p>
                  )}
                </div>
              ) : (
                <p className={catatan}>
                  Link form di aplikasi. Jawaban kandidat tersimpan dan ditinjau lewat “Tinjau
                  jawaban”. Lowongan tanpa soal prescreening melewati tahap Lolos CV.
                </p>
              )}

              <p className={`${labelIsian} mt-4`}>
                {lewatWa ? 'Soal untuk {{pertanyaan}} (opsional, urut)' : 'Soal prescreening (urut)'}
              </p>
              {pilihanPrescreening.length === 0 ? (
                <p className={kotakKosong}>
                  Pustaka prescreening masih kosong. Susun di tab <strong>Dokumen</strong> kalau
                  lowongan ini memang perlu tes awal.
                </p>
              ) : (
                <PilihUrut
                  pilihan={pilihanPrescreening.map((f) => ({
                    kunci: f.akarId,
                    judul: f.judul,
                    keterangan:
                      f.versiAktif === null
                        ? 'belum terbit, akan dilewati'
                        : `v${f.versiAktif} berlaku · ${f.soalBerlaku.filter((s) => !adalahJudul(s.bentuk)).length} soal`,
                    peringatan: f.versiAktif === null,
                  }))}
                  terpilih={draf.prescreeningIds}
                  ubah={(ids) => ubah({ prescreeningIds: ids })}
                  geser={geser}
                />
              )}
            </Langkah>

            {/* 2 · SoW */}
            <Langkah nomor={2} judul={lewatWa ? 'Link SoW (Google Docs)' : 'SoW'}>
              {lewatWa ? (
                <>
                  <div className="flex gap-2">
                    <input
                      value={draf.sowUrl}
                      onChange={(e) => ubah({ sowUrl: e.target.value })}
                      placeholder="https://docs.google.com/document/d/…/edit"
                      aria-label="Link SoW"
                      maxLength={500}
                      className={`${kotakIsian} min-w-0`}
                    />
                    {sow.ok && sow.nilai && (
                      <a
                        href={sow.nilai}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={kelasTombol('sekunder')}
                      >
                        Buka
                      </a>
                    )}
                  </div>
                  {!sow.ok ? (
                    <p className="mt-1 text-meta text-amber-800">{sow.alasan}</p>
                  ) : (
                    <p className={catatan}>
                      Masuk ke pesan prescreening lewat penanda <code>{'{{sow}}'}</code>. Pastikan
                      aksesnya “Siapa saja yang memiliki link”. Kosong = tidak memakai SoW.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className={catatan}>
                    Dibaca kandidat di akhir link prescreening, lalu disetujui atau tidak. Satu per
                    lowongan, boleh kosong. Disusun di tab Dokumen → <em>SoW lewat aplikasi</em>.
                  </p>
                  <Pilihan
                    value={draf.naskahId}
                    onChange={(e) => ubah({ naskahId: e.target.value })}
                    aria-label="SoW pustaka"
                    className={`mt-2 ${kotakIsian}`}
                  >
                    <option value="">— tidak memakai SoW —</option>
                    {pilihanNaskah.map((n) => (
                      <option key={n.akarId} value={n.akarId}>
                        {n.judul}
                        {n.versiAktif === null ? ' (belum terbit)' : ` (v${n.versiAktif} berlaku)`}
                      </option>
                    ))}
                  </Pilihan>
                  {naskahDipilih && naskahDipilih.versiAktif === null && (
                    <p className={barisAmber}>
                      SoW ini <strong>belum terbit</strong>, jadi prescreening terkirim tanpa SoW.
                      Terbitkan di tab Dokumen.
                    </p>
                  )}
                </>
              )}
            </Langkah>

            {/* 3 · Psikotes */}
            <Langkah nomor={3} judul="Paket psikotes · urutan dikerjakan">
              {penerimaLink > 0 && (
                <KotakKunci
                  jumlah={penerimaLink}
                  admin={admin}
                  darurat={darurat}
                  alasan={alasanDarurat}
                  ubahAlasan={setAlasanDarurat}
                  buka={() => setDarurat(true)}
                  batal={() => {
                    setDarurat(false);
                    setAlasanDarurat('');
                    ubah({ testCodes: awal.testCodes, ujianIds: awal.ujianIds });
                  }}
                />
              )}
              {pilihanTest.length === 0 ? (
                <p className={kotakKosong}>Belum ada tes yang terdaftar.</p>
              ) : (
                <fieldset disabled={terkunci} className="m-0 min-w-0 border-0 p-0 disabled:opacity-60">
                <PilihUrut
                  pilihan={pilihanTest.map((t) => ({
                    kunci: t.kode,
                    judul: sebutanTesHrd(t.nama, t.kode),
                    // Koma, bukan titik: "12,5 menit". Lama pengerjaan, bukan batas luar server.
                    keterangan: `${String(t.menit).replace('.', ',')} menit${t.aktif ? '' : ' · sedang dimatikan'}`,
                    peringatan: !t.aktif,
                  }))}
                  terpilih={draf.testCodes}
                  ubah={(ids) => ubah({ testCodes: ids })}
                  geser={geser}
                />
                </fieldset>
              )}
              <p className={catatan}>Tidak memilih satu pun = tahap Psikotes dilewati.</p>
              {draf.testCodes.some((k) => pilihanTest.find((t) => t.kode === k)?.aktif === false) && (
                <p className={barisAmber}>
                  Ada tes yang <strong>dimatikan</strong>, jadi link psikotes lowongan ini tidak bisa
                  dibuat. Nyalakan tesnya, atau keluarkan dari paket.
                </p>
              )}
            </Langkah>

            {/* 4 · Tes teknis */}
            <Langkah nomor={4} judul="Tes teknis · terbuka sesudah psikotes selesai">
              {pilihanUjian.length === 0 ? (
                <p className={kotakKosong}>
                  Pustaka tes teknis masih kosong. Susun di tab <strong>Dokumen</strong> kalau
                  lowongan ini memang perlu diuji.
                </p>
              ) : (
                <fieldset disabled={terkunci} className="m-0 min-w-0 border-0 p-0 disabled:opacity-60">
                {terkunci && <p className={catatan}>{pesanKunciPaket(penerimaLink)} Lihat langkah 3.</p>}
                <PilihUrut
                  pilihan={pilihanUjian.map((f) => ({
                    kunci: f.akarId,
                    judul: f.judul,
                    keterangan: f.versiAktif === null ? 'belum terbit, akan dilewati' : `v${f.versiAktif} berlaku`,
                    peringatan: f.versiAktif === null,
                  }))}
                  terpilih={draf.ujianIds}
                  ubah={(ids) => ubah({ ujianIds: ids })}
                  geser={geser}
                />
                </fieldset>
              )}
            </Langkah>

            {/* 5 · Formulir data diri */}
            <Langkah nomor={5} judul="Formulir data diri · ikut undangan interview">
              {pilihanForm.length === 0 ? (
                <p className={kotakKosong}>
                  Pustaka masih kosong. Formulir tetap terkirim, isinya isian baku saja.
                </p>
              ) : (
                <PilihUrut
                  pilihan={pilihanForm.map((f) => ({
                    kunci: f.akarId,
                    judul: f.judul,
                    keterangan: f.versiAktif === null ? 'belum terbit, akan dilewati' : `v${f.versiAktif} berlaku`,
                    peringatan: f.versiAktif === null,
                  }))}
                  terpilih={draf.formIds}
                  ubah={(ids) => ubah({ formIds: ids })}
                  geser={geser}
                />
              )}
              {/* Kalimat lama (formulir "tidak pernah sampai ke user") keliru sejak
                  27 November 2026: seluruh isi formulir tampil di tab "Formulir data
                  diri" setiap tautan /u. Yang bisa membaca disebut namanya, karena
                  isinya NIK, alamat, dan gaji — HRD perlu tahu itu sebelum memasang
                  user baru, bukan sesudahnya (review HRD 9 Desember 2026). */}
              <div className="mt-3 rounded-[10px] border border-zinc-200 bg-zinc-50 px-3.5 py-3 text-isi leading-relaxed text-zinc-800">
                <p className="m-0">
                  Setelah kandidat mengisinya, <strong>seluruh isi formulir</strong> — termasuk NIK, alamat, dan gaji
                  — terbaca oleh setiap user lowongan ini yang memegang tautan hasil (/u), <strong>tanpa login</strong>.
                  Tautan itu hidup selama lamaran berjalan, lalu 3 hari sesudah kandidat keluar.
                </p>
                <p className="m-0 mt-2 text-meta text-tinta-redup">
                  {userPembaca.length === 0
                    ? 'Saat ini belum ada user aktif yang ikut interview atau menerima hasil.'
                    : `Terbaca oleh: ${userPembaca
                        .map((u) => `${u.nama} (${u.ikutInterview ? 'penilai' : 'penerima hasil'})`)
                        .join(', ')}. Daftar ini mengikuti bagian User peminta; menonaktifkan user mencabut tautannya.`}
                </p>
              </div>
            </Langkah>
          </section>
        </div>

        {/* ===== Perjalanan pelamar ===== */}
        <aside className={`${kartu} lg:sticky lg:top-[72px]`}>
          <p className={labelIsian}>Perjalanan pelamar lowongan ini</p>
          <ol className="mt-3 space-y-2 text-isi leading-relaxed">
            <Perjalanan tahap="Inbox" dipakai>
              HRD meloloskan CV dan memetakan posisi
            </Perjalanan>
            <Perjalanan tahap="Lolos CV" dipakai={!!dipakai('LOLOS_CV')}>
              {dipakai('LOLOS_CV')
                ? lewatWa
                  ? `pertanyaan prescreening${sow.ok && sow.nilai ? ' + link SoW' : ''} lewat WhatsApp, HRD mencatat keputusan`
                  : `link prescreening${naskahDipilih ? ' + SoW' : ''} di aplikasi, HRD meninjau jawaban`
                : 'dilewati (lowongan ini tanpa prescreening)'}
            </Perjalanan>
            {/* SATU langkah (review HRD 9 Desember 2026): psikotes & tes teknis satu link,
                satu tab, satu keputusan (9i) — dua langkah di sini terbaca seolah kandidat
                melewati dua tahap terpisah. */}
            <Perjalanan tahap="Psikotes & Tes teknis" dipakai={!!dipakai('PSIKOTES') || !!dipakai('TES_TEKNIS')}>
              {dipakai('PSIKOTES') || dipakai('TES_TEKNIS')
                ? [
                    dipakai('PSIKOTES')
                      ? // Uji akhir 21 Nov 2026 (T02): layar HRD menyebut nama asli + samaran, sama dengan pilihan di atas.
                        draf.testCodes
                          .map((k, i) => {
                            const t = pilihanTest.find((x) => x.kode === k);
                            return t ? sebutanTesHrd(t.nama, t.kode) : namaUntukKandidat(k, i + 1);
                          })
                          .join(', ')
                      : null,
                    dipakai('TES_TEKNIS') ? `tes teknis: ${judulDari(pilihanUjian, draf.ujianIds)}` : null,
                  ]
                    .filter(Boolean)
                    .join('; ')
                : 'dilewati'}
            </Perjalanan>
            <Perjalanan tahap="Interview" dipakai>
              undangan
              {draf.formIds.length > 0 ? ` + ${judulDari(pilihanForm, draf.formIds)}` : ''}
              {userIkut.length > 0 ? `; ${userIkut.map((u) => u.nama).join(', ')} ikut` : ''}
            </Perjalanan>
          </ol>
          <p className="mt-3 border-t border-zinc-100 pt-3 text-meta leading-relaxed text-tinta-redup">
            {userTerima.length === 0
              ? 'Belum ada user yang menerima hasil.'
              : [
                  // Dikelompokkan per jenis hasil (12 November 2026): satu kalimat
                  // per jenis, bukan per user. Izin gabungan (9i butir 8): satu
                  // centang untuk psikotes & tes teknis.
                  ['Hasil tes (psikotes & tes teknis)', userTerima.filter((u) => u.terimaPsikotes && u.terimaUjian)] as const,
                  ['Hasil prescreening', userTerima.filter((u) => u.terimaPrescreening)] as const,
                ]
                  .filter(([, daftar]) => daftar.length > 0)
                  .map(([jenis, daftar]) => `${jenis} bisa dikirim ke ${daftar.map((u) => u.nama).join(', ')}.`)
                  .join(' ')}
          </p>
          {berubah && (
            <p className="mt-3 text-meta text-tinta-redup">
              Menurut isian yang <strong>belum disimpan</strong>.
            </p>
          )}
        </aside>
      </div>
      </fieldset>

      <datalist id="daftar-jenjang-rincian">
        {JENJANG_JABATAN.map((j) => (
          <option key={j} value={j} />
        ))}
      </datalist>
    </>
  );
}

/**
 * Kunci paket psikotes & tes teknis (9i keputusan C). Kandidat yang sudah
 * menerima link memakai paket yang beku; mengubahnya hanya lewat jalan darurat
 * admin beralasan, untuk satu simpanan.
 */
function KotakKunci({
  jumlah,
  admin,
  darurat,
  alasan,
  ubahAlasan,
  buka,
  batal,
}: {
  jumlah: number;
  admin: boolean;
  darurat: boolean;
  alasan: string;
  ubahAlasan: (s: string) => void;
  buka: () => void;
  batal: () => void;
}) {
  return (
    <div className="mb-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-meta leading-relaxed text-tinta">
      <p className="m-0">
        <strong>{pesanKunciPaket(jumlah)}</strong> Paket psikotes dan tes teknis tidak bisa diubah —
        kandidat yang sudah menerima link tetap memakai paket yang mereka terima.
      </p>
      {!darurat && admin && (
        <button type="button" onClick={buka} className={`mt-2 ${kelasTombol('bahayaGaris', 'kecil')}`}>
          Buka kunci (darurat)
        </button>
      )}
      {!darurat && !admin && <p className="m-0 mt-1 text-tinta-redup">Hanya admin yang bisa membukanya.</p>}
      {darurat && (
        <div className="mt-2">
          <label className={labelIsian}>
            Alasan membuka kunci <span className="text-rose-600">*</span>
            <textarea
              value={alasan}
              onChange={(e) => ubahAlasan(e.target.value)}
              rows={2}
              maxLength={2000}
              className={`mt-1 ${kotakIsian}`}
            />
          </label>
          <p className={catatan}>
            Minimal {MIN_ALASAN_BUKA} huruf. Berlaku untuk simpanan ini saja, tercatat atas nama Anda;
            sesudah disimpan, paketnya terkunci lagi. Yang berubah hanya link yang dibuat sesudahnya.
          </p>
          <button type="button" onClick={batal} className={`mt-2 ${kelasTombol('sekunder', 'kecil')}`}>
            Batalkan & kunci lagi
          </button>
        </div>
      )}
    </div>
  );
}

function Langkah({
  nomor,
  judul,
  children,
}: {
  nomor: number;
  judul: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-[10px] border border-zinc-200 px-3 py-3">
      <span className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-brand-100 text-meta font-semibold tabular-nums text-brand-800">
        {nomor}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-isi font-semibold text-tinta">{judul}</p>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

function Perjalanan({
  tahap,
  dipakai,
  children,
}: {
  tahap: string;
  dipakai: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className={dipakai ? 'text-tinta' : 'text-zinc-400'}>
      <strong className={dipakai ? 'text-brand-800' : 'font-semibold'}>{tahap}</strong> → {children}
    </li>
  );
}

/** Daftar kotak pilihan yang menyimpan URUTAN — urutan tampil/kerja di sisi kandidat. */
function PilihUrut({
  pilihan,
  terpilih,
  ubah,
  geser,
}: {
  pilihan: { kunci: string; judul: string; keterangan: string; peringatan: boolean }[];
  terpilih: string[];
  ubah: (ids: string[]) => void;
  geser: <T>(daftar: T[], dari: number, ke: number) => T[];
}) {
  // T108 (18 November 2026): kartu yang dipilih tampil MENURUT NOMOR URUTNYA,
  // lalu yang belum dipilih dalam urutan asal — nomor kerja dan letak kartu sepakat.
  const tampil = [
    ...terpilih.map((k) => pilihan.find((p) => p.kunci === k)).filter((p): p is (typeof pilihan)[number] => Boolean(p)),
    ...pilihan.filter((p) => !terpilih.includes(p.kunci)),
  ];
  return (
    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
      {tampil.map((p) => {
        const urutan = terpilih.indexOf(p.kunci);
        const dicentang = urutan >= 0;
        return (
          <KartuPilih
            key={p.kunci}
            dicentang={dicentang}
            urutan={urutan}
            total={terpilih.length}
            judul={p.judul}
            keterangan={p.keterangan}
            peringatan={p.peringatan}
            onToggle={() =>
              ubah(dicentang ? terpilih.filter((x) => x !== p.kunci) : [...terpilih, p.kunci])
            }
            onGeser={(arah) => ubah(geser(terpilih, urutan, urutan + arah))}
          />
        );
      })}
    </div>
  );
}

/**
 * Satu kotak pilihan yang sekaligus menampilkan nomor urutnya.
 *
 * Urutan dan pilihan disatukan di satu kotak dengan sengaja: pada bentuk
 * "centang di atas, daftar urut di bawah", satu hal yang sama muncul dua kali di
 * layar, dan yang menekan tombol ✕ di daftar bawah lalu mencari centangnya yang
 * masih menyala berhenti percaya pada keduanya.
 */
function KartuPilih({
  dicentang,
  urutan,
  total,
  judul,
  keterangan,
  peringatan,
  onToggle,
  onGeser,
}: {
  dicentang: boolean;
  /** Posisi dalam daftar terpilih, atau -1. */
  urutan: number;
  total: number;
  judul: string;
  keterangan: string;
  peringatan: boolean;
  onToggle: () => void;
  onGeser: (arah: -1 | 1) => void;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 transition ${
        dicentang ? 'border-brand-600 bg-brand-25' : 'border-zinc-200 bg-white hover:bg-zinc-50'
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={dicentang}
        className="flex min-w-0 flex-1 items-start gap-3 text-left"
      >
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-label font-bold tabular-nums ${
            dicentang ? 'bg-brand-600 text-white' : 'border border-zinc-300 bg-white text-transparent'
          }`}
        >
          {dicentang ? urutan + 1 : '·'}
        </span>
        <span className="min-w-0 space-y-0.5">
          <span
            className={`block truncate text-isi font-semibold leading-snug ${
              dicentang ? 'text-brand-800' : 'text-zinc-700'
            }`}
          >
            {judul}
          </span>
          <span className={`block text-label ${peringatan ? 'text-amber-700' : 'text-zinc-400'}`}>
            {peringatan && '⚠ '}
            {keterangan}
          </span>
        </span>
      </button>

      {dicentang && total > 1 && (
        <span className="flex shrink-0 flex-col gap-1">
          <button
            type="button"
            onClick={() => onGeser(-1)}
            disabled={urutan === 0}
            aria-label={`Naikkan ${judul}`}
            className={geserKecil}
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => onGeser(1)}
            disabled={urutan === total - 1}
            aria-label={`Turunkan ${judul}`}
            className={geserKecil}
          >
            ▼
          </button>
        </span>
      )}
    </div>
  );
}
