'use client';

import { useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Kartu } from '../_ui/Kartu';
import { KELAS_JUDUL_BAGIAN_S05 } from '../_ui/PolaHalaman';
import { Lencana } from '../_ui/Lencana';
import { SaklarSegmen } from '../_ui/SaklarSegmen';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { PenyuntingPesan, type PenyuntingPesanRef } from '../_ui/PenyuntingPesan';
import { TeksBerformat } from '../_ui/TeksBerformat';
import {
  BATAS_VERSI_WA,
  halanganPrescreeningWa,
  hurufVersi,
  KOMBINASI_ISI_TES,
  PENANDA_KIRIMAN,
  penandaUntuk,
  periksaTemplateKiriman,
  pratinjauTemplate,
  sebutanVersi,
  TAUTAN_CONTOH_PRATINJAU,
  type DataKiriman,
  type SaluranKiriman,
} from '@/lib/template-kiriman';
import { suratUndanganInterview } from '@/lib/surat-interview';
import SalinVersi, { type SumberSalin } from './SalinVersi';

/**
 * Penyunting satu template di halaman Template pesan (Tahap H3, mockup
 * TP-Prescreening / TP-Psikotes): isi → daftar periksa → kaki, lalu pratinjau
 * yang SUDAH TERISI di sebelahnya.
 *
 * Satu komponen untuk prescreening WhatsApp (per lowongan), undangan psikotes,
 * dan tidak lolos (keduanya template umum). Yang berbeda cuma sasaran dan
 * saluran yang tersedia — aturannya seluruhnya dari `template-kiriman.ts`.
 *
 * Sisi WHATSAPP berversi sejak 27 Oktober 2026 (mockup
 * `docs/mockup/template-wa-versi/`): deret versi A–E di atas penyunting, tiap
 * versi punya judul opsional dan saklar "aktif dalam rotasi". Jendela kirim
 * membagi versi aktif ke kandidat secara bergiliran mulai dari versi acak.
 * Email tetap satu template.
 *
 * Lima hal yang jangan diubah tanpa membaca ini:
 *
 *  - **Pemeriksanya `periksaTemplateKiriman()` yang sama dengan server dan
 *    jendela kirim.** Yang ditolak mematikan Simpan; peringatan tidak. Versi
 *    yang ditolak juga tidak bisa diaktifkan (server menolaknya).
 *  - **Pratinjau memakai `pratinjauTemplate()`** — pengisi yang sama dengan
 *    pengiriman sungguhan. Nama kandidatnya CONTOH dan ditandai begitu;
 *    `{{sow}}` dan `{{pertanyaan}}` diisi data sungguhan lowongannya.
 *  - **Penyimpanan lewat aksi `TEMPLATE` route `/api/hrd/kiriman`** — jalan
 *    tulis yang sama dengan "perbarui …" di jendela kirim; versi lewat
 *    `templateId` (sunting) atau `baru` (tambah).
 *  - **Prescreening tanpa versi aktif DAN tanpa soal dipasang = lowongan tanpa
 *    prescreening** (H7b: yang memasang soal tetap memakainya, tertahan di
 *    Lolos CV sampai ada versi aktif). Contoh awal baru masuk ke kotak setelah
 *    "Buat template" ditekan, dan baru berlaku setelah disimpan.
 *  - **Versi salinan dari lowongan lain masuk NONAKTIF** — kalimat ketikannya
 *    bisa menyebut lowongan sumbernya, jadi dibaca dulu sebelum diaktifkan.
 */

export type TersimpanTampil = {
  perihal: string | null;
  isi: string;
  diubahPada: string;
  diubahOleh: string | null;
};

/** Satu versi WhatsApp tersimpan. */
export type VersiTampil = TersimpanTampil & {
  id: string;
  varian: number;
  judul: string | null;
  aktif: boolean;
};

type Jenis = 'PRESCREENING_WA' | 'PSIKOTES' | 'PENOLAKAN' | 'UNDANGAN_INTERVIEW' | 'UJIAN';

const JUDUL_JENIS: Record<Jenis, string> = {
  PRESCREENING_WA: 'Prescreening',
  PSIKOTES: 'Undangan psikotes & tes teknis',
  PENOLAKAN: 'Tidak lolos',
  UNDANGAN_INTERVIEW: 'Undangan interview',
  UJIAN: 'Tes teknis',
};

const fmtWaktu = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));

/** Label bagian 12/600 abu (pola halaman, mockup H-10). */
const labelBagian = 'text-meta font-semibold text-jendela-abu';

/** Versi yang sedang dibuka: id tersimpan, atau draf versi baru. */
type PilihVersi = string | 'BARU';

type HasilPanggil = { ok: boolean; message?: string; peringatan?: string[]; id?: string };

/**
 * Penyimpan versi WhatsApp yang BUKAN `template_kiriman` — undangan interview
 * (`wa_templates`, 27 Oktober 2026): tampilannya disamakan dengan Undangan
 * psikotes, tabelnya tetap terpisah (penyatuan ditunda). Tanpa ini, versi
 * disimpan lewat `/api/hrd/kiriman`.
 */
export type PenyimpanVersi = {
  simpan: (a: { templateId: string | null; isi: string; judul: string | null; huruf: string }) => Promise<HasilPanggil>;
  aturAktif: (id: string, aktif: boolean) => Promise<HasilPanggil>;
  hapus: (id: string) => Promise<HasilPanggil>;
  /** Batas jumlah versi pustaka itu. */
  batas: number;
};

export default function PenyuntingTemplate({
  jenis,
  positionId,
  sasaran,
  saluranTersedia,
  tersimpan,
  versiWa,
  bawaan,
  contoh,
  tautanSow,
  namaTes,
  jumlahSoal,
  saklar,
  contohJadwal,
  sumberSalin,
  lowonganDitutup,
  penyimpan,
}: {
  /** Lihat `PenyimpanVersi` — hanya undangan interview. */
  penyimpan?: PenyimpanVersi;
  /**
   * Pengganti saklar/lencana saluran di pojok kanan atas (26 Oktober 2026) —
   * undangan interview memasang saklar Email | WhatsApp-nya sendiri di sini,
   * karena sisi WhatsApp-nya penyunting lain (`wa_templates`).
   */
  saklar?: ReactNode;
  /**
   * Hanya undangan interview lewat EMAIL: jadwal contoh untuk pratinjau surat
   * UTUH — pembuka ini + tabel rincian + penutup (`suratUndanganInterview()`).
   */
  contohJadwal?: { mulai: string; lokasi: string | null };
  jenis: Jenis;
  /** Lowongan pemilik template — null untuk template umum. */
  positionId: string | null;
  /** "Umum" atau nama lowongannya, untuk judul. */
  sasaran: string;
  saluranTersedia: SaluranKiriman[];
  /** Template EMAIL tersimpan. Sisi WhatsApp lewat `versiWa`. */
  tersimpan: Partial<Record<SaluranKiriman, TersimpanTampil>>;
  /** Seluruh versi WhatsApp tersimpan (aktif & nonaktif), urut A, B, C. */
  versiWa?: VersiTampil[];
  /**
   * Teks yang tampil kalau belum ada baris tersimpan — naskah bawaan aplikasi
   * (psikotes, penolakan) atau contoh awal (prescreening; baru dipakai setelah
   * "Buat template").
   */
  bawaan: Partial<Record<SaluranKiriman, { perihal: string | null; isi: string }>>;
  /** Isi penanda untuk pratinjau: nama contoh, posisi, SoW & soal sungguhan. */
  contoh: DataKiriman;
  /** Hanya prescreening: tautan SoW lowongan (null = belum ada). */
  tautanSow?: string | null;
  namaTes: string[];
  /** Hanya prescreening: jumlah soal pustaka yang terbit, untuk halangan kirim. */
  jumlahSoal?: number;
  /** Hanya prescreening: lowongan lain yang versinya bisa disalin ke sini. */
  sumberSalin?: SumberSalin[];
  /** Hanya prescreening: lowongan ini ditutup — keterangan, tidak menghalangi apa pun. */
  lowonganDitutup?: { kandidatLolosCv: number } | null;
}) {
  const router = useRouter();
  const [saluran, setSaluran] = useState<SaluranKiriman>(saluranTersedia[0]);
  const daftarVersi = versiWa ?? [];
  const batas = penyimpan?.batas ?? BATAS_VERSI_WA;
  const [pilihanVersi, setVersiPilih] = useState<PilihVersi | null>(daftarVersi[0]?.id ?? null);
  // Pilihan yang sudah tidak ada (dihapus, atau daftar baru terisi sesudah
  // disalin) jatuh ke versi pertama.
  const versiPilih: PilihVersi | null =
    pilihanVersi === 'BARU' || daftarVersi.some((v) => v.id === pilihanVersi)
      ? pilihanVersi
      : (daftarVersi[0]?.id ?? null);
  const pakaiVersi = saluran === 'WHATSAPP' && versiWa !== undefined;
  const versi = pakaiVersi && versiPilih !== 'BARU' ? (daftarVersi.find((v) => v.id === versiPilih) ?? null) : null;
  // Kunci draf: per saluran, dan per versi di sisi WhatsApp.
  const kunciDraf = pakaiVersi ? `WHATSAPP|${versiPilih ?? 'BARU'}` : saluran;

  /** Teks tersimpan yang sedang dibuka (undefined = belum pernah disimpan). */
  const t: TersimpanTampil | undefined = pakaiVersi ? (versi ?? undefined) : tersimpan[saluran];
  const awal = (): { perihal: string; isi: string; judul: string } => {
    const sumber = t ?? bawaan[saluran];
    return { perihal: sumber?.perihal ?? '', isi: sumber?.isi ?? '', judul: versi?.judul ?? '' };
  };
  const [draf, setDraf] = useState<Record<string, { perihal: string; isi: string; judul: string }>>({});
  // Prescreening yang belum punya versi mulai dari keadaan kosong — contoh
  // awal baru dimuat saat "Buat template" ditekan.
  const [mulai, setMulai] = useState(jenis !== 'PRESCREENING_WA' || daftarVersi.length > 0);
  const [sibuk, setSibuk] = useState(false);
  const [kabar, setKabar] = useState<{ ok: boolean; teks: string } | null>(null);
  const [tanyaHapus, setTanyaHapus] = useState(false);
  const [salinBuka, setSalinBuka] = useState(false);
  // Template gabungan (9i Tahap 8): pratinjau untuk ketiga kombinasi lowongan.
  const [kombinasi, setKombinasi] = useState<(typeof KOMBINASI_ISI_TES)[number]['kunci']>('KEDUANYA');
  const penandaContoh = KOMBINASI_ISI_TES.find((k) => k.kunci === kombinasi)?.penanda ?? null;
  const kotak = useRef<PenyuntingPesanRef>(null);

  const isian = draf[kunciDraf] ?? awal();
  const asli = awal();
  const berubah =
    draf[kunciDraf] !== undefined &&
    (isian.isi !== asli.isi ||
      (saluran === 'EMAIL' && isian.perihal !== asli.perihal) ||
      (pakaiVersi && isian.judul.trim() !== asli.judul.trim()));
  const versiBaru = pakaiVersi && (versiPilih === 'BARU' || (versiPilih === null && daftarVersi.length === 0));

  const hasil = periksaTemplateKiriman(
    { jenis, saluran, perihal: saluran === 'EMAIL' ? isian.perihal : null, isi: isian.isi },
    { namaTesTambahan: namaTes, ...(jenis === 'PRESCREENING_WA' ? { tautanSow: tautanSow ?? null } : {}) },
  );
  const halangan =
    jenis === 'PRESCREENING_WA' && mulai
      ? halanganPrescreeningWa({ isi: isian.isi, jumlahSoal: jumlahSoal ?? 0 })
      : null;
  const pratinjauPembuka = pratinjauTemplate(
    { perihal: saluran === 'EMAIL' ? isian.perihal : null, isi: isian.isi },
    jenis === 'PSIKOTES' ? { ...contoh, ...(penandaContoh ?? {}) } : contoh,
  );
  // Email undangan interview: yang ditulis HRD cuma pembukanya — pratinjau
  // menampilkan surat utuh lewat penyusun yang SAMA dengan pengirimnya.
  const surat =
    jenis === 'UNDANGAN_INTERVIEW' && saluran === 'EMAIL' && contohJadwal
      ? suratUndanganInterview({
          pembuka: { perihal: pratinjauPembuka.perihal ?? '', isi: pratinjauPembuka.teks },
          mulai: new Date(contohJadwal.mulai),
          lokasi: contohJadwal.lokasi,
          catatan: null,
          // Blok formulir IKUT ditampilkan (26 November 2026): pratinjau harus sama
          // dengan yang sampai ke kandidat, dan surat sungguhan hampir selalu memuatnya.
          tautanForm: TAUTAN_CONTOH_PRATINJAU,
          formSampai: null,
          perubahan: false,
          // Pratinjau = persis yang diketik; tanpa {{rincian}} tidak ada yang ditempel.
          hanyaYangDitulis: true,
        })
      : null;
  const pratinjau = surat ? { ...pratinjauPembuka, perihal: surat.perihal, teks: surat.teks } : pratinjauPembuka;

  const jumlahAktif = daftarVersi.filter((v) => v.aktif).length;
  const penuh = daftarVersi.length >= batas;
  // Huruf versi baru = nomor terkecil yang kosong — sama dengan server.
  const hurufBaru = hurufVersi(
    Array.from({ length: batas }, (_, i) => i + 1).find((n) => !daftarVersi.some((v) => v.varian === n)) ??
      daftarVersi.length + 1,
  );

  function ubah(p: { perihal?: string; isi?: string; judul?: string }) {
    setKabar(null);
    setDraf((d) => ({ ...d, [kunciDraf]: { ...isian, ...p } }));
  }

  function buangDraf(kunci = kunciDraf) {
    setDraf((d) => {
      const salin = { ...d };
      delete salin[kunci];
      return salin;
    });
  }

  function bukaVersi(id: PilihVersi, isiAwal?: { isi: string; judul: string }) {
    setKabar(null);
    setTanyaHapus(false);
    setVersiPilih(id);
    if (isiAwal) setDraf((d) => ({ ...d, [`WHATSAPP|${id}`]: { perihal: '', ...isiAwal } }));
  }

  // Disisipkan di posisi kursor penyunting, sebagai chip (26 Oktober 2026).
  function sisipkan(kunci: string) {
    kotak.current?.sisipkanPenanda(kunci);
  }

  async function panggil(body: Record<string, unknown>) {
    const res = await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as
      | { message?: string; peringatan?: string[]; id?: string; jumlah?: number }
      | null;
    return { ok: Boolean(res?.ok), json };
  }

  async function simpan() {
    setSibuk(true);
    setKabar(null);
    const { ok, json } =
      pakaiVersi && penyimpan
        ? await penyimpan
            .simpan({
              templateId: versi?.id ?? null,
              isi: isian.isi,
              judul: isian.judul.trim() || null,
              huruf: versi ? hurufVersi(versi.varian) : hurufBaru,
            })
            .then((h) => ({ ok: h.ok, json: h }))
        : await panggil({
            action: 'TEMPLATE',
            jenis,
            saluran,
            positionId,
            perihal: saluran === 'EMAIL' ? isian.perihal : null,
            isi: isian.isi,
            ...(pakaiVersi
              ? { judul: isian.judul.trim() || null, ...(versi ? { templateId: versi.id } : { baru: true }) }
              : {}),
          });
    setSibuk(false);
    if (!ok) {
      setKabar({ ok: false, teks: json?.message ?? 'Gagal menyimpan template.' });
      return;
    }
    buangDraf();
    if (pakaiVersi && !versi && json?.id) setVersiPilih(json.id);
    setKabar({
      ok: true,
      teks:
        (json?.peringatan?.length ?? 0) > 0
          ? `Tersimpan, dengan ${json!.peringatan!.length} peringatan.`
          : pakaiVersi
            ? versi
              ? 'Versi tersimpan. Pengiriman berikutnya memakai teks ini.'
              : 'Versi baru tersimpan dan langsung ikut rotasi.'
            : 'Template tersimpan. Pengiriman berikutnya memakai teks ini.',
    });
    router.refresh();
  }

  async function aturAktif(aktif: boolean) {
    if (!versi) return;
    setSibuk(true);
    setKabar(null);
    const { ok, json } = penyimpan
      ? await penyimpan.aturAktif(versi.id, aktif).then((h) => ({ ok: h.ok, json: h }))
      : await panggil({ action: 'VERSI_AKTIF', templateId: versi.id, aktif });
    setSibuk(false);
    if (!ok) {
      setKabar({ ok: false, teks: json?.message ?? 'Gagal mengubah keadaan versi.' });
      return;
    }
    setKabar({
      ok: true,
      teks: aktif
        ? `${sebutanVersi(versi)} ikut dirotasi.`
        : `${sebutanVersi(versi)} tidak ikut rotasi lagi. Versinya tetap tersimpan.`,
    });
    router.refresh();
  }

  async function hapusVersi() {
    if (!versi) return;
    setSibuk(true);
    setKabar(null);
    const { ok, json } = penyimpan
      ? await penyimpan.hapus(versi.id).then((h) => ({ ok: h.ok, json: h }))
      : await panggil({ action: 'HAPUS_VERSI', templateId: versi.id });
    setSibuk(false);
    setTanyaHapus(false);
    if (!ok) {
      setKabar({ ok: false, teks: json?.message ?? 'Gagal menghapus versi.' });
      return;
    }
    buangDraf();
    const sisa = daftarVersi.filter((v) => v.id !== versi.id);
    setVersiPilih(sisa[0]?.id ?? null);
    if (sisa.length === 0 && jenis === 'PRESCREENING_WA') setMulai(false);
    setKabar({ ok: true, teks: `${sebutanVersi(versi)} dihapus.` });
    router.refresh();
  }

  // Tombol penanda yang TIDAK ditawarkan. `penandaUntuk()` tetap apa adanya supaya
  // pesan khusus `periksaTemplateKiriman()` tetap muncul kalau penandanya diketik tangan.
  //  - `{{tenggat}}`: psikotes (ditolak — lama berlaku tidak boleh terbaca lebih panjang),
  //    Tes teknis & Tidak lolos (27 Nov 2026: naskahnya "24 jam" / tidak ada link;
  //    template lama yang memuatnya hanya diperingatkan, Tes teknis tetap mengisinya).
  //  - `{{link}}`: Tidak lolos (27 Nov 2026) — penolakan tidak membawa link, dan ditolak.
  const disembunyikan = (k: string) =>
    (k === 'tenggat' && (jenis === 'PSIKOTES' || jenis === 'UJIAN' || jenis === 'PENOLAKAN')) ||
    (k === 'link' && jenis === 'PENOLAKAN');
  const penanda = penandaUntuk(jenis, saluran).filter((k) => !disembunyikan(k));
  const keteranganPenanda = new Map<string, string>(PENANDA_KIRIMAN.map((p) => [p.kunci, p.keterangan]));
  // Versi aktif terakhir prescreening — mematikan/menghapusnya berakibat ke tahap.
  const aktifTerakhir = jenis === 'PRESCREENING_WA' && versi?.aktif && jumlahAktif === 1;
  const akibatTanpaVersi =
    (jumlahSoal ?? 0) > 0
      ? 'kandidat barunya tertahan di Lolos CV sampai ada versi aktif lagi'
      : 'kandidat barunya melewati prescreening ke tahap berikutnya';

  return (
    <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <Kartu className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={KELAS_JUDUL_BAGIAN_S05}>
            {JUDUL_JENIS[jenis]} — {sasaran}
            {pakaiVersi && mulai && (
              <span className="font-sans font-medium text-jendela-abu">
                {' '}
                · {versi ? sebutanVersi(versi) : `Versi ${hurufBaru} (baru)`}
              </span>
            )}
          </h2>
          <span className="flex items-center gap-2">
            {lowonganDitutup && <Lencana nada="netral">lowongan ditutup</Lencana>}
            {saklar ??
              (saluranTersedia.length > 1 ? (
                <SaklarSegmen
                  label="Saluran"
                  nilai={saluran}
                  onPilih={(s) => {
                    setSaluran(s);
                    setKabar(null);
                    setTanyaHapus(false);
                  }}
                  pilihan={saluranTersedia.map((s) => ({ kunci: s, teks: s === 'EMAIL' ? 'Email' : 'WhatsApp' }))}
                />
              ) : (
                <Lencana nada="hijau">{saluranTersedia[0] === 'EMAIL' ? 'Email' : 'WhatsApp'}</Lencana>
              ))}
          </span>
        </div>

        {lowonganDitutup && (
          // Lencana "lowongan ditutup" sudah di kepala kartu, jadi cukup baris abu.
          <p className="mt-3 text-meta text-tinta-redup">
            {lowonganDitutup.kandidatLolosCv > 0
              ? `${lowonganDitutup.kandidatLolosCv} kandidat masih di Lolos CV dan tetap menerima versi di bawah.`
              : 'Tidak ada kandidat di Lolos CV lagi. Versinya bisa disalin ke lowongan baru.'}
          </p>
        )}

        {/* Deret versi WhatsApp (27 Oktober 2026). */}
        {pakaiVersi && mulai && (
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={labelBagian}>
                Versi WhatsApp {positionId ? '· lowongan ini' : '· semua lowongan'}
              </p>
              <span className="text-meta text-tinta-redup">
                {daftarVersi.length} dari maks. {batas}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Versi WhatsApp">
              {daftarVersi.map((v) => {
                const dipilih = versiPilih === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="tab"
                    aria-selected={dipilih}
                    onClick={() => bukaVersi(v.id)}
                    className={`flex items-center gap-1.5 rounded-[10px] border px-2.5 py-1.5 text-isi ${
                      dipilih ? 'border-brand-600 bg-brand-50' : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    } ${v.aktif ? 'text-tinta' : 'text-zinc-500'}`}
                  >
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-label font-bold ${
                        v.aktif ? 'bg-brand-600 text-white' : 'bg-zinc-300 text-zinc-600'
                      }`}
                    >
                      {hurufVersi(v.varian)}
                    </span>
                    <span className="max-w-[10rem] truncate">{v.judul?.trim() || 'tanpa judul'}</span>
                    {!v.aktif && <span className="text-meta">· nonaktif</span>}
                    {draf[`WHATSAPP|${v.id}`] && <span title="belum disimpan">•</span>}
                  </button>
                );
              })}
              {versiPilih === 'BARU' && (
                <span className="flex items-center gap-1.5 rounded-[10px] border border-dashed border-brand-600 bg-brand-50 px-2.5 py-1.5 text-isi">
                  Versi {hurufBaru} (belum disimpan)
                </span>
              )}
              {versiPilih !== 'BARU' && daftarVersi.length > 0 && (
                <button
                  type="button"
                  disabled={penuh || sibuk}
                  onClick={() => bukaVersi('BARU', { isi: '', judul: '' })}
                  className={kelasTombol('sekunder', 'kecil')}
                  title={penuh ? `Paling banyak ${batas} versi` : undefined}
                >
                  + Tambah versi
                </button>
              )}
              {jenis === 'PRESCREENING_WA' && sumberSalin && sumberSalin.length > 0 && versiPilih !== 'BARU' && (
                <button
                  type="button"
                  disabled={penuh || sibuk}
                  onClick={() => setSalinBuka(true)}
                  className={kelasTombol('sekunder', 'kecil')}
                >
                  Salin dari lowongan lain…
                </button>
              )}
            </div>
            {/* Keterangan, bukan peringatan: baris abu. Satu-satunya yang amber
                prescreening tanpa versi aktif, karena itu memindahkan kandidat. */}
            <p
              className={`text-meta ${
                jumlahAktif === 0 && daftarVersi.length > 0 && jenis === 'PRESCREENING_WA'
                  ? 'text-amber-800'
                  : 'text-tinta-redup'
              }`}
            >
              {jumlahAktif > 1
                ? jenis === 'UNDANGAN_INTERVIEW'
                  ? `↻ Dirotasi di antara ${jumlahAktif} versi aktif. Panel kirim memilih acak, tidak mengulang versi terakhir.`
                  : `↻ Dirotasi di antara ${jumlahAktif} versi aktif, jadi pesan berurutan tidak berbunyi sama.`
                : jumlahAktif === 1
                  ? 'Hanya satu versi aktif, jadi tidak dirotasi.'
                  : daftarVersi.length > 0
                    ? jenis === 'PRESCREENING_WA'
                      ? `Tidak ada versi aktif, jadi ${akibatTanpaVersi}.`
                      : jenis === 'UNDANGAN_INTERVIEW'
                        ? 'Tidak ada versi aktif. Panel kirim WA interview meminta HRD memilih versi.'
                        : 'Tidak ada versi aktif, jadi yang terkirim naskah bawaan aplikasi.'
                    : 'Belum ada versi tersimpan.'}
              {jenis !== 'PRESCREENING_WA' && ' Email tidak dirotasi.'}
            </p>
          </div>
        )}

        {!mulai ? (
          // Kotak amber hanya kalau soal sudah dipasang (pelamar tertahan). Tanpa
          // soal dan template, lowongan sah tanpa prescreening: cukup teks abu.
          <div
            className={
              (jumlahSoal ?? 0) > 0
                ? 'mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900'
                : 'mt-4 text-isi text-tinta-redup'
            }
          >
            {(jumlahSoal ?? 0) > 0 ? (
              <>
                <p className="font-semibold">Belum ada template, prescreening lowongan ini belum bisa dikirim.</p>
                <p className="mt-1 max-w-baca text-meta">
                  Pelamarnya tertahan di Lolos CV sampai template disimpan.
                </p>
              </>
            ) : (
              <p className="max-w-baca text-meta">
                Belum ada template. Tanpa template dan soal, kandidat lowongan ini melewati prescreening ke
                tahap berikutnya.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMulai(true);
                  bukaVersi('BARU', { isi: bawaan.WHATSAPP?.isi ?? '', judul: '' });
                }}
                className={kelasTombol('utama', 'sedang')}
              >
                Buat template
              </button>
              {sumberSalin && sumberSalin.length > 0 && (
                <button type="button" onClick={() => setSalinBuka(true)} className={kelasTombol('sekunder', 'sedang')}>
                  Salin dari lowongan lain…
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {!t && !versiBaru && (
              <p className="mt-3 text-meta text-tinta-redup">
                {jenis === 'PRESCREENING_WA' ? (
                  <>Belum tersimpan — kotak berisi contoh awal.</>
                ) : jenis === 'UNDANGAN_INTERVIEW' ? (
                  // Tanpa template tersimpan email kandidat TIDAK dikirim (26 Oktober
                  // 2026) — "Atur jadwal & kirim" mematikan pilihan Email-nya.
                  <span className="block rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                    <strong>Template email interview belum dibuat.</strong> Email undangan interview belum bisa
                    dikirim sampai template ini disimpan.
                  </span>
                ) : (
                  <>
                    <Lencana nada="netral">bawaan aplikasi</Lencana> Belum ada template tersimpan untuk saluran
                    ini. Yang terkirim sekarang naskah bawaan di bawah.
                  </>
                )}
              </p>
            )}
            {versiBaru && daftarVersi.length === 0 && jenis === 'UNDANGAN_INTERVIEW' && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                <strong>Belum ada versi WhatsApp undangan interview</strong>, jadi panel kirim WA interview belum
                punya pesan. Wajib memuat {'{{tanggal}}'}, {'{{jam}}'}, dan {'{{link_formulir}}'}.
              </p>
            )}
            {versiBaru && daftarVersi.length === 0 && jenis !== 'PRESCREENING_WA' && jenis !== 'UNDANGAN_INTERVIEW' && (
              <p className="mt-3 text-meta text-tinta-redup">
                <Lencana nada="netral">bawaan aplikasi</Lencana> Belum ada versi tersimpan — yang terkirim sekarang
                naskah bawaan di bawah. Menyimpannya membuat Versi A.
              </p>
            )}

            {pakaiVersi && (
              <label className="mt-4 block">
                <span className={labelBagian}>Judul versi (opsional, hanya dibaca HRD)</span>
                <input
                  value={isian.judul}
                  maxLength={60}
                  onChange={(e) => ubah({ judul: e.target.value })}
                  placeholder="mis. Formal, Singkat, Ramah"
                  className={`${KELAS_ISIAN} mt-1.5 w-full max-w-sm`}
                />
              </label>
            )}

            {saluran === 'EMAIL' && (
              <label className="mt-4 block">
                <span className={labelBagian}>Perihal email</span>
                <input
                  value={isian.perihal}
                  onChange={(e) => ubah({ perihal: e.target.value })}
                  className={`${KELAS_ISIAN} mt-1.5 w-full`}
                />
              </label>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="text-meta text-tinta-redup">Sisipkan:</span>
              {penanda.map((k) => (
                <button
                  key={k}
                  type="button"
                  title={keteranganPenanda.get(k)}
                  // Fokus tetap di penyunting, supaya chip masuk di posisi kursor.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => sisipkan(k)}
                  className="rounded-md border border-dashed border-brand-600 bg-brand-50 px-2 py-1 text-meta font-semibold text-brand-800 hover:bg-brand-100"
                >
                  {`{{${k}}}`}
                </button>
              ))}
            </div>

            <PenyuntingPesan
              key={kunciDraf}
              ref={kotak}
              label="Isi template"
              nilai={isian.isi}
              ubah={(isi) => ubah({ isi })}
              baris={Math.min(22, Math.max(10, isian.isi.split('\n').length + 2))}
              className="mt-2"
            />

            <p className={`${labelBagian} mt-4`}>Pemeriksaan sebelum disimpan</p>
            <ul className="mt-2 space-y-1.5">
              {hasil.tolak.map((m) => (
                <li key={`x${m}`} className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2 text-isi text-rose-800">
                  <span aria-hidden="true" className="font-bold">
                    ✗
                  </span>
                  <span>
                    {m} <strong>Tidak bisa disimpan</strong> sampai dibetulkan.
                  </span>
                </li>
              ))}
              {hasil.peringatan.map((m) => (
                <li key={`!${m}`} className="flex gap-2.5 px-3 py-1 text-isi text-amber-800">
                  <span aria-hidden="true" className="font-bold">
                    !
                  </span>
                  <span>{m}</span>
                </li>
              ))}
              {halangan && (
                <li className="flex gap-2.5 px-3 py-1 text-isi text-amber-800">
                  <span aria-hidden="true" className="font-bold">
                    !
                  </span>
                  <span>Boleh disimpan, tapi belum bisa dikirim: {halangan}</span>
                </li>
              )}
              {hasil.terpenuhi.map((m) => (
                <li key={`v${m}`} className="flex gap-2.5 px-3 py-1 text-isi text-tinta">
                  <span aria-hidden="true" className="font-bold text-brand-600">
                    ✓
                  </span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>

            {kabar && (
              <p
                className={`mt-3 rounded-xl px-3 py-2 text-meta ${
                  kabar.ok ? 'bg-brand-50 text-brand-800' : 'bg-rose-50 text-rose-800'
                }`}
              >
                {kabar.teks}
              </p>
            )}

            {tanyaHapus && versi && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
                Hapus {sebutanVersi(versi)}?{' '}
                {aktifTerakhir ? (
                  <>
                    Ini versi aktif <strong>terakhir</strong>, jadi sesudahnya {akibatTanpaVersi}.
                  </>
                ) : (
                  'Riwayat kandidat yang pernah menerimanya tidak berubah.'
                )}
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setTanyaHapus(false)} className={kelasTombol('sekunder')}>
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={sibuk}
                    onClick={() => void hapusVersi()}
                    className={kelasTombol('bahaya')}
                  >
                    Hapus versi
                  </button>
                </div>
              </div>
            )}

            {pakaiVersi && versi && (
              <label className="mt-4 flex items-start gap-2 text-isi">
                <input
                  type="checkbox"
                  checked={versi.aktif}
                  disabled={sibuk || (!versi.aktif && hasil.tolak.length > 0) || berubah}
                  onChange={(e) => void aturAktif(e.target.checked)}
                  className="mt-1 accent-brand-600"
                />
                <span>
                  <strong>Aktif dalam rotasi</strong>
                  <span className="block text-meta text-tinta-redup">
                    {berubah
                      ? 'Simpan perubahan dulu sebelum mengubah keadaan aktifnya.'
                      : !versi.aktif && hasil.tolak.length > 0
                        ? 'Versi yang ditolak pemeriksaan tidak bisa diaktifkan.'
                        : aktifTerakhir
                          ? `Versi aktif terakhir. Kalau dimatikan, ${akibatTanpaVersi}.`
                          : 'Versi nonaktif tetap tersimpan, tidak ikut dipilih saat mengirim.'}
                  </span>
                </span>
              </label>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
              <div className="text-meta text-tinta-redup">
                <p>
                  {hasil.tolak.length > 0 && `${hasil.tolak.length} hal harus dibetulkan`}
                  {hasil.tolak.length > 0 && hasil.peringatan.length > 0 && ' · '}
                  {hasil.peringatan.length > 0 && `${hasil.peringatan.length} peringatan`}
                  {hasil.tolak.length === 0 && hasil.peringatan.length === 0 && 'Lolos pemeriksaan'}
                </p>
                <p>
                  {t
                    ? `Terakhir diubah ${t.diubahOleh ?? '(akun tidak dikenal)'} · ${fmtWaktu(t.diubahPada)} WIB`
                    : 'Belum pernah disimpan'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {pakaiVersi && versi && !tanyaHapus && (
                  <>
                    <button
                      type="button"
                      disabled={penuh || sibuk}
                      onClick={() =>
                        bukaVersi('BARU', {
                          isi: isian.isi,
                          judul: isian.judul.trim() ? `${isian.judul.trim()} (salinan)`.slice(0, 60) : '',
                        })
                      }
                      title={penuh ? `Paling banyak ${batas} versi` : undefined}
                      className={kelasTombol('sekunder')}
                    >
                      Gandakan
                    </button>
                    <button type="button" onClick={() => setTanyaHapus(true)} className={kelasTombol('bahayaGaris')}>
                      Hapus versi
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={sibuk || (!berubah && !versiBaru && !(jenis === 'PRESCREENING_WA' && !t))}
                  onClick={() => {
                    buangDraf();
                    if (versiPilih === 'BARU') setVersiPilih(daftarVersi[0]?.id ?? null);
                    if (jenis === 'PRESCREENING_WA' && daftarVersi.length === 0) setMulai(false);
                  }}
                  className={kelasTombol('sekunder')}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={sibuk || hasil.tolak.length > 0 || (!berubah && Boolean(t)) || !isian.isi.trim()}
                  onClick={() => void simpan()}
                  className={kelasTombol('utama')}
                >
                  {sibuk ? 'Menyimpan…' : pakaiVersi ? (versi ? 'Simpan versi' : 'Simpan versi baru') : 'Simpan template'}
                </button>
              </div>
            </div>
          </>
        )}
      </Kartu>

      <Kartu className="h-fit !bg-jendela-hijau-muda p-5 2xl:sticky 2xl:top-20">
        <p className={labelBagian}>Pratinjau · kandidat contoh</p>
        {mulai ? (
          <>
            {jenis === 'PSIKOTES' && (
              <div className="mt-2">
                <p className="m-0 mb-1 text-meta text-tinta-redup">Lowongan kandidat contoh:</p>
                <SaklarSegmen
                  pilihan={KOMBINASI_ISI_TES.map((k) => ({ kunci: k.kunci, teks: k.label }))}
                  nilai={kombinasi}
                  onPilih={setKombinasi}
                  label="Lowongan kandidat contoh"
                />
              </div>
            )}
            {saluran === 'EMAIL' && pratinjau.perihal !== null && (
              <p className="mt-2 text-isi">
                <span className="text-meta text-tinta-redup">Perihal: </span>
                <strong>{pratinjau.perihal}</strong>
              </p>
            )}
            <div
              className={`mt-2 whitespace-pre-wrap px-3.5 py-3 text-isi leading-5 text-tinta ${
                saluran === 'WHATSAPP' ? 'rounded-xl rounded-bl-sm bg-brand-100' : 'rounded-xl border border-zinc-200'
              }`}
            >
              {pratinjau.teks ? <TeksBerformat teks={pratinjau.teks} /> : <span className="text-tinta-redup">—</span>}
            </div>
            {pratinjau.kosong.length > 0 && (
              <p className="mt-2 text-meta text-amber-800">
                Kosong di pratinjau: {pratinjau.kosong.map((k) => `{{${k}}}`).join(', ')}
                {pratinjau.kosong.includes('sow') && ' (lowongan ini belum punya link SoW)'}
                {pratinjau.kosong.includes('pertanyaan') && ' (belum ada soal prescreening yang terbit)'}.
              </p>
            )}
            <p className="mt-2 text-meta text-tinta-redup">
              Nama kandidatnya contoh.{' '}
              {jenis === 'PRESCREENING_WA'
                ? 'Pertanyaan dan link SoW diambil dari lowongan ini, bukan contoh.'
                : jenis === 'UNDANGAN_INTERVIEW' && saluran === 'WHATSAPP'
                  ? 'Jadwalnya contoh. Saat dikirim, tanggal, jam, dan tempat diambil dari jadwal kandidat.'
                  : jenis === 'UNDANGAN_INTERVIEW'
                  ? /\{\{\s*rincian\s*\}\}/.test(isian.isi)
                    ? 'Jadwal dan link formulir disisipkan di tempat {{rincian}}. Jadwalnya contoh; link formulir tidak ikut kalau kandidat sudah mengisinya.'
                    : 'Tanpa {{rincian}}, surat ini tidak memuat jadwal. Sisipkan penandanya di tempat jadwal seharusnya muncul.'
                  : jenis === 'PSIKOTES'
                    ? `{{isi_tes}} terisi "${penandaContoh?.isi_tes ?? ''}"; {{aturan_waktu}} ${penandaContoh?.aturan_waktu ? 'terisi kalimat batas waktu psikotes' : 'kosong, barisnya hilang (tes teknis tidak dihitung waktunya)'}. Saat dikirim, keduanya mengikuti lowongan (atau isi link) kandidat. Link kandidat baru dibuat saat dikirim.`
                    : 'Link kandidat baru dibuat saat dikirim.'}
            </p>
          </>
        ) : (
          <p className="mt-2 text-meta text-tinta-redup">Belum ada template untuk dipratinjau.</p>
        )}
      </Kartu>

      {salinBuka && positionId && sumberSalin && (
        <SalinVersi
          keNama={sasaran}
          kePositionId={positionId}
          tempat={batas - daftarVersi.length}
          hurufBerikutnya={(i) =>
            hurufVersi(
              Array.from({ length: batas }, (_, n) => n + 1).filter(
                (n) => !daftarVersi.some((v) => v.varian === n),
              )[i] ?? daftarVersi.length + i + 1,
            )
          }
          sumber={sumberSalin}
          tutup={() => setSalinBuka(false)}
          selesai={(jumlah) => {
            setSalinBuka(false);
            setMulai(true);
            setKabar({
              ok: true,
              teks: `${jumlah} versi disalin dalam keadaan nonaktif. Baca dulu, lalu centang "Aktif dalam rotasi".`,
            });
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
