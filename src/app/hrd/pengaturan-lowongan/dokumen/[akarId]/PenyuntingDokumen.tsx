'use client';

import Link from 'next/link';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';
import { fetchAman, fetchAtauGagal } from '@/lib/fetch-aman';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  BENTUK_UTAMA,
  KETERANGAN_BENTUK,
  adalahJudul,
  bentukTersedia,
  bisaBerkunci,
  bisaBertautanBahan,
  butuhPilihan,
  langkahForm,
  MAKS_BARIS_BAWAAN,
  BATAS_MAKS_BARIS,
  nomorPertanyaan,
  periksaFormTerbit,
  pilihanKunci,
  kelompokDraf,
  nilaiPemicu,
  sebutanBentuk,
  teksPertanyaanWa,
  type BentukJawaban,
  type JenisFormPilihan,
  type NilaiJawaban,
  type PeranForm,
  type PertanyaanDraf,
} from '@/lib/screening';
import { bisaJadiPemicu } from '@/lib/syarat-tampil';
import { kodeHilang } from '@/lib/tata-isian';
import { IsiBagian } from '@/app/s/[token]/FormScreeningKandidat';
import CobaIsiKandidat from './CobaIsiKandidat';
import { KELAS_KARTU } from '../../../_ui/Kartu';
import { KELAS_ISIAN, KELAS_LABEL } from '../../../_ui/Isian';
import { kelasTombol } from '../../../_ui/Tombol';
import { SaklarSegmen } from '../../../_ui/SaklarSegmen';
import { Lencana } from '../../../_ui/Lencana';
import { IconGembok } from '../../../_ui/Icons';
import { useTahanKeluar } from '../../../_ui/useTahanKeluar';
import { waktuTampil } from '../../../screening/_ui';
import type { KeluargaForm, VersiForm } from '../../../screening/pustaka-dokumen';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { pesanKunciDokumen } from '@/lib/kunci-paket';
import { MIN_ALASAN_BUKA, periksaAlasanBuka } from '@/lib/sesi-buka';
import { kalimatIsianFormulirPertama } from '@/lib/profil-kandidat';

/**
 * Penyunting satu dokumen — halaman penuh, tiga kolom (M1, 23 Oktober 2026).
 *
 * Kiri: susunan bagian & pertanyaan, bisa diseret. Tengah: kartu pertanyaan,
 * hanya SATU yang terbuka. Kanan: pratinjau yang ikut berubah saat mengetik.
 * Di layar sempit ketiganya turun bertumpuk.
 *
 * Dua tombol simpan (keputusan 23 Okt 2026):
 *
 *  - **"Simpan sebagai versi N+1"** — terbit DAN berlaku sekaligus. Lowongan
 *    menunjuk AKAR dokumen, jadi pengiriman berikutnya langsung memakai versi
 *    itu; yang sudah terkirim tidak berubah (dibekukan).
 *  - **"Simpan draf"** — mesin draf yang sudah ada: isi tersimpan tanpa nomor
 *    versi, tidak dikirim ke siapa pun.
 *
 * Keduanya lewat `simpanDokumen()` (satu transaksi, penjaga dua HRD → 409).
 * Aturan yang dipakai SAMA dengan server: `rapikanDraf()`/`periksaFormTerbit()`
 * untuk penerbitan, `nomorPertanyaan()` untuk nomor, `teksPertanyaanWa()`
 * untuk pratinjau WhatsApp, dan `IsiBagian` dari halaman `/s/` untuk pratinjau
 * kandidat — tidak ada penyusun kedua.
 *
 * Isi yang ditulis HRD tidak dirapikan diam-diam: yang dikirim ke server persis
 * yang terlihat di kotak isian.
 */

/**
 * Baris di layar. Syarat "tampil hanya jika…" menunjuk pemicunya lewat `pemicuId`
 * (id layar), bukan nomor urut — supaya menggeser baris tidak memindahkan syarat
 * ke pertanyaan lain. Nomor urutnya disusun ulang saat dikirim (`polos`).
 */
type Baris = PertanyaanDraf & { _id: string; pemicuId?: string | null };

type Isi = {
  judul: string;
  jenisId: string | null;
  petunjuk: string;
  pertanyaan: Baris[];
};

const SEBUTAN: Record<PeranForm, { jenis: string; ini: string; kelompok: string; tambahKelompok: string }> = {
  PRESCREENING: { jenis: 'Prescreening', ini: 'prescreening', kelompok: 'Susunan', tambahKelompok: '+ Judul bagian' },
  UJIAN: { jenis: 'Tes teknis', ini: 'tes teknis', kelompok: 'Susunan', tambahKelompok: '+ Judul bagian' },
  FORM: { jenis: 'Formulir data diri', ini: 'formulir data diri', kelompok: 'Kelompok isian', tambahKelompok: '+ Kelompok' },
};

const JENIS_URL: Record<PeranForm, string> = { PRESCREENING: 'prescreening', UJIAN: 'tes-teknis', FORM: 'data-diri' };

let urutan = 0;
const idBaru = () => `b${Date.now().toString(36)}${(urutan++).toString(36)}`;

function isiDari(v: VersiForm | null): Isi {
  const baris: Baris[] = (v?.pertanyaan ?? []).map((p) => ({
    ...p,
    pilihan: [...p.pilihan],
    kunci: [...p.kunci],
    tautanBahan: p.tautanBahan ?? null,
    _id: idBaru(),
  }));
  // Nomor urut pemicu → id layar.
  for (const b of baris) b.pemicuId = b.syarat ? (baris[b.syarat.pemicu - 1]?._id ?? null) : null;
  return {
    judul: v?.judul ?? '',
    jenisId: v?.jenisId ?? null,
    petunjuk: v?.petunjuk ?? '',
    pertanyaan: baris,
  };
}

/** Isi tanpa `_id` — bentuk yang dikirim & dibandingkan. */
function polos(isi: Isi) {
  return {
    judul: isi.judul,
    jenisId: isi.jenisId,
    petunjuk: isi.petunjuk,
    pertanyaan: isi.pertanyaan.map(({ _id, pemicuId, ...p }) => {
      void _id;
      // Id layar pemicu → nomor urut saat ini. Pemicu yang sudah dihapus = syarat dilepas.
      const ke = pemicuId ? isi.pertanyaan.findIndex((q) => q._id === pemicuId) : -1;
      return {
        ...p,
        syarat: p.syarat && ke >= 0 ? { ...p.syarat, pemicu: ke + 1 } : null,
        subBagian: p.subBagian ?? false,
      };
    }),
  };
}

/** Akhir bagian yang diawali judul di `i` (eksklusif) — judul berikutnya atau ujung daftar. */
function batasBagian(daftar: { bentuk: BentukJawaban }[], i: number): number {
  let j = i + 1;
  while (j < daftar.length && !adalahJudul(daftar[j].bentuk)) j++;
  return j;
}

/** Rentang baris yang ikut bergerak: satu pertanyaan, atau satu bagian utuh. */
function rentang(daftar: { bentuk: BentukJawaban }[], i: number): [number, number] {
  return adalahJudul(daftar[i].bentuk) ? [i, batasBagian(daftar, i)] : [i, i + 1];
}

/** Pindahkan rentang [dari, sampai) supaya mulai sebelum `ke` (indeks pada daftar asal). */
function pindahRentang<T>(daftar: T[], dari: number, sampai: number, ke: number): T[] {
  if (ke >= dari && ke <= sampai) return daftar;
  const potong = daftar.slice(dari, sampai);
  const sisa = [...daftar.slice(0, dari), ...daftar.slice(sampai)];
  const sisip = ke > sampai ? ke - (sampai - dari) : ke;
  return [...sisa.slice(0, sisip), ...potong, ...sisa.slice(sisip)];
}

export default function PenyuntingDokumen({
  keluarga,
  terkunciDi,
  admin,
  jenis,
  isianBaku,
}: {
  keluarga: KeluargaForm;
  /** Lowongan terkunci yang memasang dokumen tes teknis ini (9i 6c); kosong = bebas. */
  terkunciDi: string[];
  /** Peran dari guard — jalan darurat hanya untuk admin. */
  admin: boolean;
  jenis: JenisFormPilihan[];
  isianBaku: { kunci: string; label: string; keterangan: string }[];
}) {
  const router = useRouter();
  const peran = keluarga.peran;
  const kata = SEBUTAN[peran];
  const alamatDaftar = `/hrd/pengaturan-lowongan?tab=dokumen&jenis=${JENIS_URL[peran]}`;

  const berlakuAwal = keluarga.versi.find((v) => v.dipakai && v.versi !== null) ?? null;
  const drafAwal = keluarga.versi.find((v) => v.versi === null) ?? null;

  // Penjaga dua HRD: versi berlaku & waktu simpan draf yang DILIHAT layar ini.
  const [dariVersiId, setDariVersiId] = useState<string | null>(berlakuAwal?.id ?? null);
  const [versiBerlaku, setVersiBerlaku] = useState<number | null>(berlakuAwal?.versi ?? null);
  const [drafDiubahPada, setDrafDiubahPada] = useState<number | null>(
    drafAwal ? new Date(drafAwal.diubahPada).getTime() : null,
  );
  const versiTertinggi = Math.max(0, ...keluarga.versi.map((v) => v.versi ?? 0));
  const [versiBerikut, setVersiBerikut] = useState(versiTertinggi + 1);

  // Tanpa versi berlaku, draf yang ada langsung jadi titik awal. Kalau keduanya
  // ada, HRD memilih lewat kotak "Ada draf belum terbit" (versi berlaku dulu).
  const [isi, setIsi] = useState<Isi>(() => isiDari(berlakuAwal ? berlakuAwal : drafAwal));
  const [tersimpan, setTersimpan] = useState(() => JSON.stringify(polos(isiDari(berlakuAwal ? berlakuAwal : drafAwal))));
  const [tanyaDraf, setTanyaDraf] = useState(Boolean(berlakuAwal && drafAwal));
  /**
   * Isi versi yang BERLAKU, untuk mematikan "Simpan sebagai versi N" kalau isinya
   * sama persis (27 Oktober 2026, permintaan HRD) — tanpa itu satu ketukan
   * membuat versi kembar yang langsung dipakai lowongan. Server tidak memeriksa
   * isi yang sama; penjagaannya di layar.
   */
  const [isiBerlaku, setIsiBerlaku] = useState<string | null>(() =>
    berlakuAwal ? JSON.stringify(polos(isiDari(berlakuAwal))) : null,
  );

  const [buka, setBuka] = useState<string | null>(null);
  const [pratinjau, setPratinjau] = useState<'WA' | 'APLIKASI'>('WA');
  const [jawabanContoh, setJawabanContoh] = useState<Record<string, NilaiJawaban>>({});
  const [barisContoh, setBarisContoh] = useState<Record<string, Record<string, NilaiJawaban>[]>>({});
  /** Pratinjau formulir data diri ikut berlangkah (K-I), seperti halaman kandidat. */
  const [langkahPratinjau, setLangkahPratinjau] = useState(0);
  /** "Coba isi seperti kandidat" — pop-up simulasi, tanpa menyimpan apa pun. */
  const [cobaIsi, setCobaIsi] = useState(false);
  // Stabil: `Modal` memasang ulang pendengar Esc tiap kali `tutup` berganti.
  const tutupCobaIsi = useCallback(() => setCobaIsi(false), []);
  const [busy, setBusy] = useState<'DRAF' | 'VERSI' | null>(null);
  const [error, setError] = useState<{ pesan: string; konflik: boolean } | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);
  // Jalan darurat admin atas dokumen terkunci — satu simpanan, lalu terkunci lagi.
  const [darurat, setDarurat] = useState(false);
  const [alasanDarurat, setAlasanDarurat] = useState('');
  const terkunci = terkunciDi.length > 0 && !darurat;
  const [tampilMasalah, setTampilMasalah] = useState(false);

  const [tempel, setTempel] = useState('');
  const [bentukTempel, setBentukTempel] = useState<BentukJawaban>(peran === 'UJIAN' ? 'TEKS_PANJANG' : 'TEKS_SINGKAT');
  const [wajibTempel, setWajibTempel] = useState(true);

  const seret = useRef<number | null>(null);
  const [sasaranSeret, setSasaranSeret] = useState<number | null>(null);

  const berubah = JSON.stringify(polos(isi)) !== tersimpan;
  const samaDenganBerlaku = isiBerlaku !== null && JSON.stringify(polos(isi)) === isiBerlaku;
  useTahanKeluar(berubah, 'Ada perubahan yang belum disimpan. Tinggalkan halaman ini dan buang perubahannya?');

  const nomor = useMemo(() => nomorPertanyaan(isi.pertanyaan), [isi.pertanyaan]);
  const masalah = useMemo(() => periksaFormTerbit({ ...polos(isi), peran }), [isi, peran]);
  // Isian berkode yang ada di versi berlaku tetapi dihapus dari draf: ringkasan
  // Periksa ulang/HRD yang merujuknya akan kosong. Peringatan, bukan penolakan.
  const kodeDihapus = useMemo(
    () => (berlakuAwal ? kodeHilang(isiDari(berlakuAwal).pertanyaan, isi.pertanyaan) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isi.pertanyaan],
  );
  const tersedia = bentukTersedia(peran);

  function ubah(bagian: Partial<Isi>) {
    setIsi((x) => ({ ...x, ...bagian }));
  }
  /**
   * Pertanyaan yang boleh jadi pemicu baris ke-`i`: Ya/Tidak atau pilihan, letaknya
   * sebelum `i`; pemicu di dalam bagian berulang hanya untuk bagian yang sama.
   */
  function pemicuSebelum(i: number): PemicuPilihan[] {
    const grup = kelompokDraf(isi.pertanyaan);
    return isi.pertanyaan.slice(0, i).flatMap((q, j) =>
      bisaJadiPemicu(q.bentuk) && (grup[j] === null || grup[j] === grup[i])
        ? [{ id: q._id, nomor: nomor[j], label: q.label || '(pertanyaan belum ditulis)', nilai: nilaiPemicu(q) }]
        : [],
    );
  }
  function ubahBaris(id: string, bagian: Partial<Baris>) {
    setIsi((x) => ({ ...x, pertanyaan: x.pertanyaan.map((p) => (p._id === id ? { ...p, ...bagian } : p)) }));
  }
  function tambah(bentuk: BentukJawaban) {
    const b: Baris = {
      _id: idBaru(),
      label: '',
      bentuk,
      hint: null,
      pilihan: butuhPilihan(bentuk) ? ['', ''] : [],
      kunci: [],
      wajib: !adalahJudul(bentuk),
      tautanBahan: null,
    };
    setIsi((x) => ({ ...x, pertanyaan: [...x.pertanyaan, b] }));
    setBuka(b._id);
  }
  function geser(id: string, arah: -1 | 1) {
    setIsi((x) => {
      const i = x.pertanyaan.findIndex((p) => p._id === id);
      if (i < 0) return x;
      const [a, z] = rentang(x.pertanyaan, i);
      // Naik: sebelum baris/bagian sebelumnya. Turun: sesudah yang berikutnya.
      if (arah === -1) {
        if (a === 0) return x;
        let ke = a - 1;
        if (adalahJudul(x.pertanyaan[i].bentuk)) {
          while (ke > 0 && !adalahJudul(x.pertanyaan[ke].bentuk)) ke--;
        }
        return { ...x, pertanyaan: pindahRentang(x.pertanyaan, a, z, ke) };
      }
      if (z >= x.pertanyaan.length) return x;
      const [, zBerikut] = adalahJudul(x.pertanyaan[i].bentuk) ? rentang(x.pertanyaan, z) : [z, z + 1];
      return { ...x, pertanyaan: pindahRentang(x.pertanyaan, a, z, zBerikut) };
    });
  }
  function gandakan(id: string) {
    setIsi((x) => {
      const i = x.pertanyaan.findIndex((p) => p._id === id);
      if (i < 0) return x;
      const [a, z] = rentang(x.pertanyaan, i);
      const salinan = x.pertanyaan
        .slice(a, z)
        // Kode tetap TIDAK ikut digandakan — kode unik per formulir; salinan adalah isian baru.
        .map((p) => ({ ...p, pilihan: [...p.pilihan], kunci: [...p.kunci], tata: tanpaKode(p.tata), _id: idBaru() }));
      return { ...x, pertanyaan: [...x.pertanyaan.slice(0, z), ...salinan, ...x.pertanyaan.slice(z)] };
    });
  }
  function hapus(id: string) {
    setIsi((x) => ({ ...x, pertanyaan: x.pertanyaan.filter((p) => p._id !== id) }));
    if (buka === id) setBuka(null);
  }
  function lepasSeret(ke: number) {
    const dari = seret.current;
    seret.current = null;
    setSasaranSeret(null);
    if (dari === null) return;
    setIsi((x) => {
      const [a, z] = rentang(x.pertanyaan, dari);
      return { ...x, pertanyaan: pindahRentang(x.pertanyaan, a, z, ke) };
    });
  }

  /** "Tempel banyak" (27 Agu 2026, dipertahankan): satu baris = satu pertanyaan, `#` = judul bagian. */
  function tempelBanyak() {
    const baru: Baris[] = tempel
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s !== '')
      .map((s) => {
        const judul = s.startsWith('#');
        const bentuk: BentukJawaban = judul ? 'JUDUL_BAGIAN' : bentukTempel;
        return {
          _id: idBaru(),
          label: judul ? s.replace(/^#+\s*/, '') : s,
          bentuk,
          hint: null,
          pilihan: butuhPilihan(bentuk) ? ['', ''] : [],
          kunci: [],
          wajib: judul ? false : wajibTempel,
          tautanBahan: null,
        };
      });
    if (baru.length === 0) return;
    setIsi((x) => ({ ...x, pertanyaan: [...x.pertanyaan, ...baru] }));
    setTempel('');
    setKabar(`${baru.length} baris ditambahkan di ujung daftar.`);
  }

  /** "Gandakan dokumen" (9i C3): salinan jadi dokumen baru berupa draf, lalu dibuka. */
  async function gandakanDokumen() {
    setError(null);
    const res = await fetchAtauGagal('/api/hrd/screening/form', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'GANDAKAN', akarId: keluarga.akarId }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || typeof out.id !== 'string') {
      setError({ pesan: out.message ?? 'Gagal menggandakan dokumen.', konflik: false });
      return;
    }
    router.push(`/hrd/pengaturan-lowongan/dokumen/${out.id}`);
  }

  async function simpan(terbitkan: boolean) {
    if (terbitkan && masalah.length > 0) {
      setTampilMasalah(true);
      return;
    }
    if (terbitkan && terkunciDi.length > 0) {
      const salah = darurat ? periksaAlasanBuka(alasanDarurat) : pesanKunciDokumen(terkunciDi);
      if (salah) {
        setError({ pesan: salah, konflik: false });
        return;
      }
    }
    setBusy(terbitkan ? 'VERSI' : 'DRAF');
    setError(null);
    setKabar(null);
    const kirim = polos(isi);
    const res = await fetchAman(`/api/hrd/screening/dokumen/${keluarga.akarId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        judul: kirim.judul,
        jenisId: peran === 'FORM' ? kirim.jenisId : null,
        petunjuk: peran === 'UJIAN' ? kirim.petunjuk : null,
        pertanyaan: kirim.pertanyaan,
        dariVersiId,
        drafDiubahPada,
        terbitkan,
        ...(terbitkan && darurat && terkunciDi.length > 0 ? { darurat: { alasan: alasanDarurat.trim() } } : {}),
      }),
    });
    if (!res) {
      setBusy(null);
      setError({ pesan: PESAN_KONEKSI_SIMPAN, konflik: false });
      return;
    }
    const out = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError({ pesan: out.message ?? PESAN_GAGAL_MENYIMPAN, konflik: Boolean(out.konflik) });
      return;
    }
    setTersimpan(JSON.stringify(kirim));
    setTanyaDraf(false);
    if (terbitkan) {
      setDarurat(false);
      setAlasanDarurat('');
      setIsiBerlaku(JSON.stringify(kirim));
      setDariVersiId(out.id);
      setVersiBerlaku(out.versi);
      setVersiBerikut(out.versi + 1);
      setDrafDiubahPada(null);
      setKabar(
        `Tersimpan sebagai versi ${out.versi} dan langsung berlaku.` +
          (keluarga.dipakaiDi.length > 0 ? ' Pengiriman berikutnya memakai versi ini.' : ''),
      );
    } else {
      setDrafDiubahPada(out.drafDiubahPada);
      setKabar('Draf tersimpan. Kandidat tetap menerima versi yang berlaku.');
    }
    router.refresh();
  }

  const terakhir = [...keluarga.versi].sort((a, b) => b.diubahPada.localeCompare(a.diubahPada))[0] ?? null;
  const pemakaiWa = keluarga.dipakaiDi.filter((l) => l.mode === 'WHATSAPP');

  // Bentuk untuk pratinjau `/s/` — `IsiBagian` yang sama dengan halaman kandidat.
  const semuaPratinjau = {
    judul: isi.judul || '(belum diberi judul)',
    versi: null,
    ujian: peran === 'UJIAN',
    petunjuk: peran === 'UJIAN' ? isi.petunjuk.trim() || null : null,
    // Bernomor untuk prescreening & tes teknis (K-M) — sama dengan /s/.
    bernomor: peran !== 'FORM',
    pertanyaan: isi.pertanyaan.map((p) => ({
      id: p._id,
      label: p.label || '(pertanyaan belum ditulis)',
      bentuk: p.bentuk,
      hint: p.hint ?? null,
      pilihan: p.pilihan.filter((x) => x.trim() !== ''),
      wajib: p.wajib,
      tautanBahan: p.tautanBahan ?? null,
      berulang: p.berulang ?? false,
      maksBaris: p.maksBaris ?? null,
      // Syarat memakai id layar pemicunya — id yang sama dengan `id` di sini.
      syarat: p.syarat && p.pemicuId ? { pemicuId: p.pemicuId, cara: p.syarat.cara, nilai: p.syarat.nilai } : null,
      subBagian: p.subBagian ?? false,
      tata: p.tata ?? null,
    })),
  };
  // Formulir data diri: langkah dipotong `langkahForm()` — pemotong yang sama
  // dengan halaman kandidat (langkah pertama = isian baku + sebelum judul).
  const langkahP = peran === 'FORM' ? langkahForm(semuaPratinjau.pertanyaan) : [{ judul: null, dari: 0, sampai: semuaPratinjau.pertanyaan.length }];
  // Sama dengan halaman kandidat (FormDataDiri): langkah pertama yang kosong digabung
  // ke langkah berikutnya — isian baku tampil di langkah "Data pribadi".
  if (peran === 'FORM' && langkahP.length > 1 && langkahP[0].sampai === langkahP[0].dari) langkahP.shift();
  const lp = Math.min(langkahPratinjau, langkahP.length - 1);
  const bagianPratinjau = {
    ...semuaPratinjau,
    pertanyaan: semuaPratinjau.pertanyaan.slice(langkahP[lp].dari, langkahP[lp].sampai),
  };
  const nomorPratinjau = new Map(isi.pertanyaan.map((p, i) => [p._id, nomor[i]]));

  return (
    <div className="space-y-4">
      <div>
        <nav aria-label="Jejak" className="text-meta text-tinta-redup">
          <Link href="/hrd/pengaturan-lowongan?tab=lowongan" className="hover:text-tinta">
            Pengaturan lowongan
          </Link>{' '}
          ›{' '}
          <Link href="/hrd/pengaturan-lowongan?tab=dokumen" className="hover:text-tinta">
            Dokumen
          </Link>{' '}
          ›{' '}
          <Link href={alamatDaftar} className="hover:text-tinta">
            {kata.jenis}
          </Link>
        </nav>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="m-0 font-judul text-judul font-black text-tinta">Sunting {kata.ini}</h1>
            <p className="mt-1 text-meta text-tinta-redup">
              {versiBerlaku !== null ? `Versi ${versiBerlaku}` : 'Belum pernah terbit'}
              {terakhir && ` · terakhir diubah ${terakhir.diubahOleh ?? '—'}, ${waktuTampil(terakhir.diubahPada)}`}
              {berubah && (
                <>
                  {' · '}
                  <span className="font-medium text-amber-800">ada perubahan yang belum disimpan</span>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={alamatDaftar} className={kelasTombol('sekunder', 'sedang')}>
              Batal
            </Link>
            <button
              type="button"
              onClick={() => simpan(false)}
              disabled={busy !== null || !berubah}
              className={kelasTombol('sekunder', 'sedang')}
            >
              {busy === 'DRAF' ? 'Menyimpan…' : 'Simpan draf'}
            </button>
            <button
              type="button"
              onClick={() => simpan(true)}
              disabled={busy !== null || samaDenganBerlaku || terkunci}
              title={
                terkunci
                  ? pesanKunciDokumen(terkunciDi)
                  : samaDenganBerlaku
                  ? `Isinya sama persis dengan versi ${versiBerlaku} yang berlaku. Tidak ada yang perlu disimpan`
                  : masalah.length > 0
                    ? `${masalah.length} hal perlu dibetulkan dulu`
                    : undefined
              }
              className={kelasTombol('utama', 'sedang')}
            >
              {busy === 'VERSI' ? 'Menyimpan…' : `Simpan sebagai versi ${versiBerikut}`}
            </button>
          </div>
        </div>
      </div>

      {terkunciDi.length > 0 && (
        <div className={`${KELAS_KARTU} p-3 text-isi leading-relaxed text-tinta`}>
          <p className="m-0 flex items-start gap-2">
            <IconGembok className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
            <span>
              <strong>{pesanKunciDokumen(terkunciDi)}</strong> Kandidat yang sudah menerima link tetap memakai
              versi yang mereka terima. Simpan draf tetap boleh. Untuk isi baru, gandakan dokumen ini lalu
              pasang salinannya di lowongan yang belum terkunci.
            </span>
          </p>
          <button
            type="button"
            onClick={() => void gandakanDokumen()}
            disabled={busy !== null}
            className={`mt-2 mr-2 ${kelasTombol('sekunder', 'kecil')}`}
          >
            Gandakan dokumen
          </button>
          {admin && !darurat && (
            <button type="button" onClick={() => setDarurat(true)} className={`mt-2 ${kelasTombol('bahayaGaris', 'kecil')}`}>
              Buka kunci (darurat)
            </button>
          )}
          {darurat && (
            <div className="mt-2">
              <label className={`block ${KELAS_LABEL}`}>
                Alasan membuka kunci <span className="text-rose-600">*</span>
                <textarea
                  value={alasanDarurat}
                  onChange={(e) => setAlasanDarurat(e.target.value)}
                  rows={2}
                  maxLength={2000}
                  className={`mt-1 w-full ${KELAS_ISIAN}`}
                />
              </label>
              <p className="mt-1 text-meta text-tinta-redup">
                Minimal {MIN_ALASAN_BUKA} huruf. Berlaku untuk satu kali “Simpan sebagai versi”, tercatat atas nama
                Anda; sesudahnya terkunci lagi. Hanya link yang dibuat sesudahnya memakai isi baru.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDarurat(false);
                  setAlasanDarurat('');
                }}
                className={`mt-2 ${kelasTombol('sekunder', 'kecil')}`}
              >
                Batalkan & kunci lagi
              </button>
            </div>
          )}
        </div>
      )}

      {/* Keterangan jenis dokumen. */}
      <p className={`${KELAS_KARTU} flex items-start gap-2 p-3 text-isi text-zinc-700`}>
        {peran === 'FORM' && <IconGembok className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />}
        <span>
          {peran === 'PRESCREENING' ? (
            <>
              Lowongan lewat WhatsApp mengirim soal ini sebagai teks bernomor lewat{' '}
              <code>{'{{pertanyaan}}'}</code>. Mode aplikasi mengirimnya sebagai link.
            </>
          ) : peran === 'UJIAN' ? (
            <>
              Dikerjakan kandidat lewat link aplikasi setelah psikotes. Jawaban tersimpan dan ditinjau HRD di
              pop-up Tinjau jawaban. Tidak ada kunci jawaban. HRD yang menilai.
            </>
          ) : (
            <>
              Dikirim bersama undangan interview. Isinya hanya terlihat HRD dan{' '}
              <strong>tidak pernah ikut terkirim ke user peminta</strong>.
            </>
          )}
        </span>
      </p>

      {/* Baris abu SEBELUM menyimpan: lowongan DIBUKA yang memakai dokumen ini.
          Kotak berwarna satu-satunya di halaman ini untuk draf yang akan tertimpa.
          role="note" dibaca uji/m1/m1.spec.ts. */}
      {keluarga.dipakaiDi.length > 0 && (
        <p role="note" className="text-meta text-tinta-redup">
          <span>
            Dipasang di {keluarga.dipakaiDi.length} lowongan yang dibuka:{' '}
            {keluarga.dipakaiDi.map((l, i) => (
              <span key={l.id}>
                {i > 0 && ', '}
                <strong>{l.sebutan}</strong>
                {peran === 'PRESCREENING' && ` (lewat ${l.mode === 'WHATSAPP' ? 'WhatsApp' : 'aplikasi'})`}
              </span>
            ))}
            . Menyimpan sebagai versi {versiBerikut} membuat pengiriman berikutnya memakai versi {versiBerikut}.
          </span>
        </p>
      )}

      {tanyaDraf && drafAwal && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
          <p>
            <strong>Ada draf belum terbit</strong> dari {drafAwal.diubahOleh ?? 'HRD'}, {waktuTampil(drafAwal.diubahPada)}.
            Yang tampil versi berlaku (v{versiBerlaku}), dan menyimpan apa pun akan menimpa draf itu.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={kelasTombol('sekunder')}
              onClick={() => {
                // Draf itu sudah tersimpan — memulainya bukan perubahan.
                const dariDraf = isiDari(drafAwal);
                setIsi(dariDraf);
                setTersimpan(JSON.stringify(polos(dariDraf)));
                setBuka(null);
                setTanyaDraf(false);
              }}
            >
              Mulai dari draf
            </button>
            <button type="button" className={kelasTombol('sekunder')} onClick={() => setTanyaDraf(false)}>
              Tetap dari versi berlaku
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
          {error.pesan}
          {error.konflik && (
            <button type="button" onClick={() => window.location.reload()} className={`ml-2 ${kelasTombol('sekunder')}`}>
              Muat ulang
            </button>
          )}
        </div>
      )}
      {kabar && <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-isi text-brand-800">{kabar}</p>}
      {kodeDihapus.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
          <p className="font-semibold">Peringatan sebelum terbit — {kodeDihapus.length} isian berkode dihapus:</p>
          <p className="mt-1">
            {kodeDihapus.map((k) => <code key={k} className="mr-1.5 rounded bg-white px-1">{k}</code>)}
          </p>
          <p className="mt-1 text-meta">Ringkasan Periksa ulang kandidat dan ringkasan di layar HRD yang memakai kode ini akan kosong. Jawaban lama tidak berubah.</p>
        </div>
      )}
      {tampilMasalah && masalah.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
          <p className="font-semibold">Belum bisa disimpan sebagai versi baru — {masalah.length} hal perlu dibetulkan:</p>
          <ul className="mt-1 space-y-0.5">
            {masalah.map((m, i) => (
              <li key={i}>• {m.pertanyaan ? `Pertanyaan ${m.pertanyaan}: ` : ''}{m.pesan}</li>
            ))}
          </ul>
          <p className="mt-1 text-meta">“Simpan draf” tetap bisa dipakai untuk pekerjaan yang belum selesai.</p>
        </div>
      )}

      <div className="flex flex-wrap items-start gap-4">
        {/* ============================================ KIRI: susunan */}
        <aside className={`${KELAS_KARTU} flex-[0_1_250px] min-w-[220px] p-3 lg:sticky lg:top-[72px]`}>
          <p className="px-1 pb-2 text-meta font-medium text-tinta-redup">{kata.kelompok}</p>
          {isi.pertanyaan.length === 0 ? (
            <p className="px-1 text-meta text-tinta-redup">Belum ada isi.</p>
          ) : (
            <ol className="space-y-0.5">
              {isi.pertanyaan.map((p, i) => {
                const judul = adalahJudul(p.bentuk);
                const isiBagian = judul ? batasBagian(isi.pertanyaan, i) - i - 1 : 0;
                return (
                  <li
                    key={p._id}
                    draggable
                    onDragStart={(e) => {
                      seret.current = i;
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setSasaranSeret(i);
                    }}
                    onDragEnd={() => {
                      seret.current = null;
                      setSasaranSeret(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      lepasSeret(i);
                    }}
                    className={`flex cursor-grab items-center gap-1.5 rounded-lg px-1.5 py-1 text-meta ${
                      sasaranSeret === i ? 'border-t-2 border-brand-600' : ''
                    } ${buka === p._id ? 'bg-brand-50 font-semibold text-brand-800' : 'text-zinc-700 hover:bg-zinc-50'} ${
                      judul ? '' : 'pl-5'
                    }`}
                  >
                    <span aria-hidden className="select-none text-zinc-400">⠿</span>
                    <button
                      type="button"
                      onClick={() => setBuka(p._id)}
                      className={`min-w-0 flex-1 truncate text-left ${judul ? 'font-semibold text-tinta' : ''}`}
                    >
                      {judul ? p.label || '(judul bagian)' : `${nomor[i]} ${p.label || '(belum ditulis)'}`}
                    </button>
                    {judul && peran === 'FORM' && <span className="tabular-nums text-tinta-redup">{isiBagian}</span>}
                  </li>
                );
              })}
              {/* Sasaran lepas di ujung daftar. */}
              <li
                onDragOver={(e) => {
                  e.preventDefault();
                  setSasaranSeret(isi.pertanyaan.length);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  lepasSeret(isi.pertanyaan.length);
                }}
                className={`h-3 ${sasaranSeret === isi.pertanyaan.length ? 'border-t-2 border-brand-600' : ''}`}
              />
            </ol>
          )}
          <p className="mt-2 border-t border-zinc-100 px-1 pt-2 text-meta text-tinta-redup">
            Seret untuk mengubah urutan. Judul bagian ikut membawa isinya. Nomor dihitung ulang otomatis.
          </p>
        </aside>

        {/* ============================================ TENGAH: kartu */}
        <section className="min-w-0 flex-[999_1_560px] space-y-3">
          <div className={`${KELAS_KARTU} space-y-3 p-4`}>
            <div>
              <label className={`block ${KELAS_LABEL}`} htmlFor="nama-dokumen">
                Nama dokumen
              </label>
              <input
                id="nama-dokumen"
                value={isi.judul}
                onChange={(e) => ubah({ judul: e.target.value })}
                maxLength={200}
                className={`${KELAS_ISIAN} mt-1 w-full`}
              />
              <p className="mt-1 text-meta text-tinta-redup">
                {peran === 'PRESCREENING'
                  ? 'Muncul di pilihan Rincian lowongan. Di mode aplikasi, juga jadi judul bagian di halaman kandidat.'
                  : 'Muncul di pilihan Rincian lowongan dan jadi judul bagian di halaman kandidat.'}
              </p>
            </div>
            {peran === 'FORM' && (
              <div>
                <label className={`block ${KELAS_LABEL}`} htmlFor="jenis-dokumen">
                  Jenis form
                </label>
                <Pilihan
                  id="jenis-dokumen"
                  value={isi.jenisId ?? ''}
                  onChange={(e) => ubah({ jenisId: e.target.value || null })}
                  className={`${KELAS_ISIAN} mt-1 w-full`}
                >
                  <option value="">— pilih —</option>
                  {jenis.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.nama}
                    </option>
                  ))}
                </Pilihan>
              </div>
            )}
            {peran === 'UJIAN' && (
              <div>
                <label className={`block ${KELAS_LABEL}`} htmlFor="petunjuk">
                  Petunjuk pengerjaan{' '}
                  <span className="font-normal normal-case tracking-normal text-tinta-redup">
                    (tampil di halaman pertama, sebelum soal)
                  </span>
                </label>
                <textarea
                  id="petunjuk"
                  value={isi.petunjuk}
                  onChange={(e) => ubah({ petunjuk: e.target.value })}
                  rows={3}
                  className={`${KELAS_ISIAN} mt-1 w-full`}
                />
              </div>
            )}
          </div>

          {/* Formulir data diri: isian baku yang selalu ikut, terkunci. */}
          {peran === 'FORM' && (
            <div className={`${KELAS_KARTU} p-4`}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-meta font-medium text-tinta-redup">Data Anda</p>
                <p className="text-meta text-tinta-redup">{isianBaku.length} isian terisi otomatis</p>
              </div>
              <ul className="mt-2 divide-y divide-zinc-100">
                {isianBaku.map((b) => (
                  <li key={b.kunci} className="flex items-center gap-2 py-2 text-isi">
                    <IconGembok className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                    <span className="min-w-0 flex-1 rounded bg-zinc-100 px-2 py-1 text-zinc-700">{b.label}</span>
                    <span className="w-48 shrink-0 text-meta text-tinta-redup">{b.keterangan}</span>
                    <span className="w-12 shrink-0 text-right text-meta text-tinta-redup">Selalu</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-meta text-tinta-redup">
                Isian ini selalu ikut dan tidak bisa dihapus.
              </p>
              {/* T043: daftar dibaca dari label formulir /t (ISIAN_PROFIL), bukan diketik tetap. */}
              <p className="mt-2 text-meta text-tinta-redup">{kalimatIsianFormulirPertama()}</p>
              <p className="text-meta text-tinta-redup">Pertanyaan yang sama tidak perlu ditulis lagi di sini.</p>
            </div>
          )}

          {isi.pertanyaan.map((p, i) =>
            adalahJudul(p.bentuk) ? (
              <KartuJudul
                key={p._id}
                p={p}
                peran={peran}
                pemicuTersedia={pemicuSebelum(i)}
                aktif={buka === p._id}
                buka={() => setBuka(p._id)}
                ubah={(b) => ubahBaris(p._id, b)}
                naik={() => geser(p._id, -1)}
                turun={() => geser(p._id, 1)}
                gandakan={() => gandakan(p._id)}
                hapus={() => hapus(p._id)}
              />
            ) : (
              <KartuPertanyaan
                key={p._id}
                p={p}
                nomor={nomor[i]}
                peran={peran}
                pemicuTersedia={pemicuSebelum(i)}
                tersedia={tersedia}
                aktif={buka === p._id}
                buka={() => setBuka(buka === p._id ? null : p._id)}
                ubah={(b) => ubahBaris(p._id, b)}
                naik={() => geser(p._id, -1)}
                turun={() => geser(p._id, 1)}
                gandakan={() => gandakan(p._id)}
                hapus={() => hapus(p._id)}
              />
            ),
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => tambah(peran === 'UJIAN' ? 'TEKS_PANJANG' : 'TEKS_SINGKAT')}
              className="rounded-xl border border-dashed border-zinc-300 bg-white py-3 text-isi font-medium text-brand-700 hover:border-brand-600"
            >
              {peran === 'FORM' ? '+ Isian' : '+ Pertanyaan'}
            </button>
            <button
              type="button"
              onClick={() => tambah('JUDUL_BAGIAN')}
              className="rounded-xl border border-dashed border-zinc-300 bg-white py-3 text-isi font-medium text-brand-700 hover:border-brand-600"
            >
              {kata.tambahKelompok}
            </button>
          </div>

          {/* Tempel banyak — dipertahankan (keputusan 23 Okt 2026), sekunder. */}
          <details className={`${KELAS_KARTU} p-4`}>
            <summary className="cursor-pointer text-isi font-medium text-tinta">Tempel banyak pertanyaan sekaligus</summary>
            <p className="mt-2 text-meta text-tinta-redup">
              Satu baris jadi satu pertanyaan. Baris berawalan <code>#</code> jadi judul bagian. Semua baris memakai satu
              bentuk jawaban, betulkan per kartu sesudahnya.
            </p>
            <textarea
              value={tempel}
              onChange={(e) => setTempel(e.target.value)}
              rows={5}
              aria-label="Pertanyaan yang ditempel"
              className={`${KELAS_ISIAN} mt-2 w-full`}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Pilihan
                value={bentukTempel}
                onChange={(e) => setBentukTempel(e.target.value as BentukJawaban)}
                aria-label="Bentuk jawaban baris yang ditempel"
                className={KELAS_ISIAN}
              >
                {tersedia
                  .filter((b) => !adalahJudul(b))
                  .map((b) => (
                    <option key={b} value={b}>
                      {sebutanBentuk(peran, b, true)}
                    </option>
                  ))}
              </Pilihan>
              <label className="flex items-center gap-1.5 text-isi text-zinc-700">
                <input type="checkbox" checked={wajibTempel} onChange={(e) => setWajibTempel(e.target.checked)} />
                Wajib dijawab
              </label>
              <button type="button" onClick={tempelBanyak} disabled={tempel.trim() === ''} className={kelasTombol('sekunder')}>
                Tambahkan
              </button>
            </div>
          </details>
        </section>

        {/* ============================================ KANAN: pratinjau */}
        <aside className={`${KELAS_KARTU} min-w-0 flex-[1_1_340px] space-y-3 p-4 lg:sticky lg:top-[72px]`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-meta font-medium text-tinta-redup">
              {peran === 'PRESCREENING' ? 'Pratinjau' : peran === 'UJIAN' ? 'Pratinjau halaman kandidat' : 'Pratinjau formulir kandidat'}
            </p>
            {peran === 'PRESCREENING' && (
              <SaklarSegmen<'WA' | 'APLIKASI'>
                label="Mode pratinjau"
                nilai={pratinjau}
                onPilih={setPratinjau}
                pilihan={[
                  { kunci: 'WA', teks: 'Teks WhatsApp' },
                  { kunci: 'APLIKASI', teks: 'Lewat aplikasi' },
                ]}
              />
            )}
          </div>

          {peran === 'PRESCREENING' && pratinjau === 'WA' ? (
            <>
              <p className="text-meta text-tinta-redup">
                Isi penanda <code>{'{{pertanyaan}}'}</code>, diperbarui saat Anda mengetik.
              </p>
              <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-sans text-isi text-tinta">
                {teksPertanyaanWa(polos(isi).pertanyaan) || '(belum ada pertanyaan)'}
              </pre>
              <p className="text-meta text-tinta-redup">
                Pesan lengkap (dengan sapaan dan link SoW) diatur di Template pesan.
              </p>
              {pemakaiWa.map((l) => (
                <Link
                  key={l.id}
                  href={`/hrd/template-pesan?tab=prescreening&lowongan=${encodeURIComponent(l.id)}`}
                  className="block text-meta font-medium text-brand-700 hover:text-brand-750"
                >
                  Buka template prescreening {l.sebutan}
                </Link>
              ))}
            </>
          ) : (
            <>
              <p className="text-meta text-tinta-redup">
                {peran === 'FORM'
                  ? 'Seperti yang dilihat kandidat, lebar layar ponsel. Isian baku tampil di atasnya.'
                  : 'Seperti yang dilihat kandidat. Isiannya bisa dicoba, tanpa tersimpan.'}
              </p>
              <div className={`rounded-lg bg-brand-50 p-3 ${peran === 'FORM' ? 'mx-auto max-w-[340px]' : ''}`}>
                <div className="space-y-4 rounded-lg bg-white p-4">
                  {langkahP.length > 1 && (
                    <p className="text-meta font-medium text-tinta-redup">
                      Langkah {lp + 1} dari {langkahP.length}
                      {langkahP[lp].judul ? ` · ${langkahP[lp].judul}` : ' · Identitas'}
                    </p>
                  )}
                  {peran === 'FORM' && lp === 0 && (
                    <ul className="space-y-1 text-meta text-tinta-redup">
                      {isianBaku.map((b) => (
                        <li key={b.kunci}>{b.label} — terisi otomatis</li>
                      ))}
                    </ul>
                  )}
                  <IsiBagian
                    bagian={bagianPratinjau}
                    nomorPer={nomorPratinjau}
                    jawaban={jawabanContoh}
                    ubah={(id, nilai) => setJawabanContoh((x) => ({ ...x, [id]: nilai }))}
                    baris={barisContoh}
                    ubahBaris={(id, isiBaru) => setBarisContoh((x) => ({ ...x, [id]: isiBaru }))}
                    pesanUntuk={() => null}
                  />
                  {bagianPratinjau.pertanyaan.length === 0 && (
                    <p className="text-meta text-tinta-redup">(belum ada isi)</p>
                  )}
                  {langkahP.length > 1 && (
                    <div className="flex justify-between gap-2">
                      <button
                        type="button"
                        disabled={lp === 0}
                        onClick={() => setLangkahPratinjau(lp - 1)}
                        className={kelasTombol('sekunder', 'kecil')}
                      >
                        Kembali
                      </button>
                      <button
                        type="button"
                        disabled={lp >= langkahP.length - 1}
                        onClick={() => setLangkahPratinjau(lp + 1)}
                        className={kelasTombol('utama', 'kecil')}
                      >
                        Lanjut
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCobaIsi(true)}
                className={kelasTombol('utama', 'sedang', 'w-full justify-center')}
              >
                Coba isi seperti kandidat
              </button>
              <p className="text-meta text-tinta-redup">
                Memakai isi yang sedang disunting. Pertanyaan yang belum disimpan ikut dicoba. Tidak ada yang
                tersimpan atau dikirim.
              </p>
              <p className="text-meta text-tinta-redup">Nomor soal dihitung menyeluruh di semua bagian satu tautan.</p>
            </>
          )}
        </aside>
      </div>

      {cobaIsi && (
        <CobaIsiKandidat
          judul={isi.judul}
          versi={berubah ? 'perubahan belum disimpan ikut dicoba' : 'isi yang sedang dibuka'}
          peran={peran}
          pertanyaan={semuaPratinjau.pertanyaan.map((p, i) => ({ ...p, kunci: isi.pertanyaan[i].kunci }))}
          nomorPer={nomorPratinjau}
          isianBaku={isianBaku}
          tutup={tutupCobaIsi}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ kartu

type AksiKartu = {
  naik: () => void;
  turun: () => void;
  gandakan: () => void;
  hapus: () => void;
};

/** Satu pertanyaan yang boleh jadi pemicu "tampil hanya jika…". */
type PemicuPilihan = { id: string; nomor: number | null; label: string; nilai: string[] };

const tulisNilai = (x: string) => (x === 'YA' ? 'Ya' : x === 'TIDAK' ? 'Tidak' : x);

/**
 * Tata letak satu isian di halaman kandidat (26 Nov 2026) — lebar, label pendek,
 * kotak pengelompok, bentuk tampil. Bagian tata lain (ringkasan, centang) ikut
 * tersimpan apa adanya walau tidak disunting di sini.
 */
function tanpaKode(t: Baris['tata']): Baris['tata'] {
  if (!t?.kode) return t ?? null;
  const { kode: _k, ...sisa } = t;
  void _k;
  return Object.keys(sisa).length ? sisa : null;
}

function KotakTata({ p, ubah, judul }: { p: Baris; ubah: (b: Partial<Baris>) => void; judul: boolean }) {
  const t = p.tata ?? {};
  const set = (bagian: Partial<NonNullable<Baris['tata']>>) => {
    const baru = { ...t, ...bagian };
    for (const k of Object.keys(baru) as (keyof typeof baru)[]) if (baru[k] === '' || baru[k] === undefined) delete baru[k];
    ubah({ tata: Object.keys(baru).length ? baru : null });
  };
  return (
    <details className="rounded-lg border border-zinc-200 bg-white p-2.5 text-isi">
      <summary className="cursor-pointer text-meta font-medium text-zinc-600">Tata letak di halaman kandidat</summary>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {t.kode && (
          <label className="block sm:col-span-2">
            <span className="text-meta text-tinta-redup">Kode tetap (terkunci — dipakai ringkasan, tidak ikut berubah walau bunyinya diganti)</span>
            <input value={t.kode} readOnly disabled className={`${KELAS_ISIAN} mt-1 w-full bg-zinc-50 font-mono`} />
          </label>
        )}
        {judul ? (
          <>
            <label className="block">
              <span className="text-meta text-tinta-redup">Gaya judul</span>
              <Pilihan value={t.gayaJudul ?? 'judul'} onChange={(e) => set({ gayaJudul: e.target.value === 'judul' ? undefined : (e.target.value as 'label' | 'kosong') })} className={`${KELAS_ISIAN} mt-1 w-full`}>
                <option value="judul">Judul bagian</option>
                <option value="label">Label kecil</option>
                <option value="kosong">Tidak digambar</option>
              </Pilihan>
            </label>
            {p.syarat && (
              <label className="block">
                <span className="text-meta text-tinta-redup">Tanda &quot;muncul karena…&quot; ({'{nilai}'} = jawaban)</span>
                <input value={t.labelSyarat ?? ''} onChange={(e) => set({ labelSyarat: e.target.value })} placeholder="muncul karena status: {nilai}" className={`${KELAS_ISIAN} mt-1 w-full`} />
              </label>
            )}
          </>
        ) : (
          <>
            <label className="block">
              <span className="text-meta text-tinta-redup">Lebar</span>
              <Pilihan value={t.lebar ?? ''} onChange={(e) => set({ lebar: (e.target.value || undefined) as 'penuh' | 'setengah' | 'sepertiga' | undefined })} className={`${KELAS_ISIAN} mt-1 w-full`}>
                <option value="">Otomatis</option>
                <option value="penuh">Penuh</option>
                <option value="setengah">½ baris</option>
                <option value="sepertiga">⅓ baris</option>
              </Pilihan>
            </label>
            <label className="block">
              <span className="text-meta text-tinta-redup">Bentuk tampil</span>
              <Pilihan value={t.tampil ?? ''} onChange={(e) => set({ tampil: (e.target.value || undefined) as 'tombol' | 'pilihan' | 'centang' | 'tahun' | undefined })} className={`${KELAS_ISIAN} mt-1 w-full`}>
                <option value="">Otomatis</option>
                <option value="tombol">Tombol</option>
                <option value="pilihan">Kotak pilihan</option>
                <option value="centang">Centang (Ya/Tidak)</option>
                <option value="tahun">Pilihan tahun (angka)</option>
              </Pilihan>
            </label>
            <label className="block">
              <span className="text-meta text-tinta-redup">Label pendek (dibaca kandidat)</span>
              <input value={t.labelPendek ?? ''} onChange={(e) => set({ labelPendek: e.target.value })} className={`${KELAS_ISIAN} mt-1 w-full`} />
            </label>
            <label className="block">
              <span className="text-meta text-tinta-redup">Kotak pengelompok (judul)</span>
              <input value={t.kotak ?? ''} onChange={(e) => set({ kotak: e.target.value })} placeholder="mis. Kontak 1" className={`${KELAS_ISIAN} mt-1 w-full`} />
            </label>
            <label className="flex items-center gap-2 text-meta text-zinc-700">
              <input type="checkbox" checked={t.sensitif === true} onChange={(e) => set({ sensitif: e.target.checked || undefined })} />
              Tandai &quot;sensitif&quot; di layar HRD
            </label>
            {/* Review HRD 9 Desember 2026: NIK "123" lolos di formulir yang disusun lewat
                layar, karena penanda `format: 'ktp'` (aturan `minta16Angka()`) hanya
                ada di formulir bawaan. Sekarang bisa dipasang HRD sendiri. */}
            {p.bentuk === 'TEKS_SINGKAT' && (
              <label className="flex items-center gap-2 text-meta text-zinc-700">
                <input type="checkbox" checked={t.format === 'ktp'} onChange={(e) => set({ format: e.target.checked ? 'ktp' : undefined })} />
                Nomor KTP (NIK) — wajib 16 angka
              </label>
            )}
          </>
        )}
      </div>
    </details>
  );
}

/**
 * "Tampil hanya jika…" (26 Nov 2026) — formulir data diri saja. Pilih
 * pertanyaan pemicu (Ya/Tidak atau pilihan, letaknya sebelum baris ini), cara
 * (dijawab / dijawab selain), lalu jawabannya. Aturan terbitnya `periksaSyaratDraf()`.
 */
function KotakSyarat({
  p,
  pemicu,
  ubah,
  judul,
}: {
  p: Baris;
  pemicu: PemicuPilihan[];
  ubah: (b: Partial<Baris>) => void;
  judul: boolean;
}) {
  const aktif = Boolean(p.syarat);
  const sasaran = pemicu.find((x) => x.id === p.pemicuId) ?? null;
  const pasang = (id: string) => {
    const q = pemicu.find((x) => x.id === id);
    if (!q) return;
    ubah({ pemicuId: id, syarat: { pemicu: 1, cara: 'SAMA', nilai: q.nilai.slice(0, 1) } });
  };
  const s = p.syarat;
  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-isi">
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={aktif}
          disabled={!aktif && pemicu.length === 0}
          onChange={(e) => (e.target.checked && pemicu[0] ? pasang(pemicu[0].id) : ubah({ syarat: null, pemicuId: null }))}
          className="h-4 w-4"
        />
        {judul ? 'Tampilkan bagian ini hanya jika…' : 'Tampil hanya jika…'}
        {!aktif && pemicu.length === 0 && (
          <span className="text-meta text-tinta-redup">(belum ada pertanyaan Ya/Tidak atau pilihan sebelum baris ini)</span>
        )}
      </label>
      {s && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Pilihan
            value={sasaran?.id ?? ''}
            onChange={(e) => pasang(e.target.value)}
            aria-label="Pertanyaan pemicu"
            className={`${KELAS_ISIAN} min-w-0 max-w-xs`}
          >
            {!sasaran && <option value="">— pilih pertanyaan —</option>}
            {pemicu.map((q) => (
              <option key={q.id} value={q.id}>
                {q.nomor ? `${q.nomor}. ` : ''}
                {q.label.slice(0, 60)}
              </option>
            ))}
          </Pilihan>
          <Pilihan
            value={s.cara}
            onChange={(e) => ubah({ syarat: { ...s, cara: e.target.value === 'TIDAK_SAMA' ? 'TIDAK_SAMA' : 'SAMA' } })}
            aria-label="Cara"
            className={`${KELAS_ISIAN} w-auto`}
          >
            <option value="SAMA">dijawab</option>
            <option value="TIDAK_SAMA">dijawab selain</option>
          </Pilihan>
          {sasaran?.nilai.map((x) => (
            <label key={x} className="flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-1">
              <input
                type="checkbox"
                checked={s.nilai.includes(x)}
                onChange={(e) =>
                  ubah({ syarat: { ...s, nilai: e.target.checked ? [...s.nilai, x] : s.nilai.filter((y) => y !== x) } })
                }
              />
              {tulisNilai(x)}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function TombolKartu({ naik, turun, gandakan, hapus, labelHapus }: AksiKartu & { labelHapus: string }) {
  const k = 'rounded-md px-2 py-1 text-meta text-zinc-600 hover:bg-zinc-100';
  return (
    <span className="flex items-center gap-0.5">
      <button type="button" onClick={naik} aria-label="Naikkan" title="Naikkan" className={k}>
        ▲
      </button>
      <button type="button" onClick={turun} aria-label="Turunkan" title="Turunkan" className={k}>
        ▼
      </button>
      <button type="button" onClick={gandakan} aria-label="Gandakan" title="Gandakan" className={k}>
        ⧉
      </button>
      <button
        type="button"
        onClick={hapus}
        aria-label={labelHapus}
        title={labelHapus}
        className="rounded-md px-2 py-1 text-meta text-rose-700 hover:bg-rose-50"
      >
        ✕
      </button>
    </span>
  );
}

function KartuJudul({
  p,
  peran,
  aktif,
  buka,
  ubah,
  pemicuTersedia,
  ...aksi
}: AksiKartu & {
  p: Baris;
  peran: PeranForm;
  aktif: boolean;
  buka: () => void;
  ubah: (b: Partial<Baris>) => void;
  pemicuTersedia: PemicuPilihan[];
}) {
  return (
    <div
      onFocus={buka}
      className={`rounded-xl border bg-zinc-50 p-3 ${aktif ? 'border-brand-600 ring-2 ring-brand-100' : 'border-zinc-200'}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="min-w-0 flex-1">
          <span className={`block ${KELAS_LABEL}`}>{peran === 'FORM' ? 'Nama kelompok' : 'Judul bagian'}</span>
          <input
            value={p.label}
            onChange={(e) => ubah({ label: e.target.value })}
            maxLength={400}
            className={`${KELAS_ISIAN} mt-1 w-full font-semibold`}
          />
        </label>
        <span className="text-meta text-tinta-redup">tidak dinomori</span>
        <TombolKartu {...aksi} labelHapus="Hapus bagian (isinya tetap)" />
      </div>
      {/* Kelompok berulang (K-J) — formulir data diri saja: kandidat mengisi
          pertanyaan kelompok ini per baris, sampai batasnya. */}
      {peran === 'FORM' && (
        <div className="mt-2 flex flex-wrap items-center gap-3 text-isi">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={p.berulang ?? false}
              onChange={(e) =>
                ubah({ berulang: e.target.checked, maksBaris: e.target.checked ? (p.maksBaris ?? MAKS_BARIS_BAWAAN) : null })
              }
              className="h-4 w-4"
            />
            Boleh berulang (kandidat menambah baris)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={p.subBagian ?? false}
              onChange={(e) => ubah(e.target.checked ? { subBagian: true } : { subBagian: false, syarat: null, pemicuId: null })}
              className="h-4 w-4"
            />
            Sub-bagian (tetap di langkah sebelumnya)
          </label>
          {p.berulang && (
            <label className="flex items-center gap-2">
              maksimal
              <input
                type="number"
                min={1}
                max={BATAS_MAKS_BARIS}
                value={p.maksBaris ?? MAKS_BARIS_BAWAAN}
                onChange={(e) => ubah({ maksBaris: e.target.value === '' ? null : Number(e.target.value) })}
                className={`${KELAS_ISIAN} w-16`}
                aria-label="Maksimal baris"
              />
              baris
            </label>
          )}
        </div>
      )}
      {peran === 'FORM' && p.subBagian && (aktif || p.syarat) && (
        <div className="mt-2 space-y-2">
          <KotakSyarat p={p} pemicu={pemicuTersedia} ubah={ubah} judul />
          <KotakTata p={p} ubah={ubah} judul />
        </div>
      )}
      {aktif && (
        <label className="mt-2 block">
          <span className="text-meta text-tinta-redup">Keterangan bagian (opsional)</span>
          <input
            value={p.hint ?? ''}
            onChange={(e) => ubah({ hint: e.target.value || null })}
            maxLength={400}
            className={`${KELAS_ISIAN} mt-1 w-full`}
          />
        </label>
      )}
    </div>
  );
}

function KartuPertanyaan({
  p,
  nomor,
  peran,
  tersedia,
  aktif,
  buka,
  ubah,
  pemicuTersedia,
  ...aksi
}: AksiKartu & {
  p: Baris;
  nomor: number | null;
  peran: PeranForm;
  tersedia: BentukJawaban[];
  aktif: boolean;
  buka: () => void;
  ubah: (b: Partial<Baris>) => void;
  pemicuTersedia: PemicuPilihan[];
}) {
  const utama = BENTUK_UTAMA[peran];
  // Bentuk lama yang sudah dipakai dokumen ini tetap tampil apa adanya — pilihan
  // yang hilang dari daftar akan mengganti bentuknya diam-diam.
  const lainnya = tersedia.filter((b) => !utama.includes(b) && !adalahJudul(b) && b !== 'PILIHAN_BANYAK');
  const nilaiPilih = p.bentuk === 'PILIHAN_BANYAK' ? 'PILIHAN_SATU' : p.bentuk;
  const pilihan = butuhPilihan(p.bentuk);

  if (!aktif) {
    return (
      <button
        type="button"
        onClick={buka}
        className="flex w-full items-center gap-3 rounded-xl border border-zinc-200 bg-white p-3 text-left hover:border-zinc-300"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-meta font-semibold tabular-nums text-zinc-700">
          {nomor}
        </span>
        <span className="min-w-0 flex-1 truncate text-isi text-tinta">{p.label || '(pertanyaan belum ditulis)'}</span>
        {p.syarat && <Lencana nada="cokelat">bersyarat</Lencana>}
        <Lencana>{sebutanBentuk(peran, p.bentuk, true)}</Lencana>
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-brand-600 bg-white p-4 ring-2 ring-brand-100">
      <div className="flex items-start gap-3">
        <span className="mt-6 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-meta font-semibold tabular-nums text-white">
          {nomor}
        </span>
        <label className="min-w-0 flex-1">
          <span className={`block ${KELAS_LABEL}`}>{peran === 'UJIAN' ? 'Pertanyaan atau instruksi tugas' : 'Pertanyaan'}</span>
          {peran === 'UJIAN' ? (
            <textarea
              value={p.label}
              onChange={(e) => ubah({ label: e.target.value })}
              maxLength={400}
              rows={3}
              autoFocus
              className={`${KELAS_ISIAN} mt-1 w-full`}
            />
          ) : (
            <input
              value={p.label}
              onChange={(e) => ubah({ label: e.target.value })}
              maxLength={400}
              autoFocus
              className={`${KELAS_ISIAN} mt-1 w-full`}
            />
          )}
        </label>
      </div>

      <label className="block">
        <span className={`block ${KELAS_LABEL}`}>{peran === 'FORM' ? 'Jenis isian' : 'Jenis jawaban'}</span>
        <Pilihan
          value={nilaiPilih}
          onChange={(e) => {
            const b = e.target.value as BentukJawaban;
            ubah({
              bentuk: b,
              pilihan: butuhPilihan(b) ? (p.pilihan.length > 0 ? p.pilihan : ['', '']) : [],
              kunci: bisaBerkunci(b) ? p.kunci : [],
            });
          }}
          className={`${KELAS_ISIAN} mt-1 w-full max-w-xs`}
        >
          {utama.map((b) => (
            <option key={b} value={b}>
              {sebutanBentuk(peran, b)}
            </option>
          ))}
          {lainnya.length > 0 && (
            <optgroup label="Lainnya">
              {lainnya.map((b) => (
                <option key={b} value={b}>
                  {sebutanBentuk(peran, b)}
                </option>
              ))}
            </optgroup>
          )}
        </Pilihan>
        {KETERANGAN_BENTUK[p.bentuk] && p.bentuk !== 'TAUTAN' && (
          <span className="mt-1 block text-meta text-tinta-redup">{KETERANGAN_BENTUK[p.bentuk]}</span>
        )}
      </label>

      {pilihan && (
        <div>
          <span className={`block ${KELAS_LABEL}`}>Pilihan</span>
          <ul className="mt-1 space-y-1.5">
            {p.pilihan.map((x, j) => (
              <li key={j} className="flex items-center gap-2">
                <span className="w-5 text-meta text-tinta-redup">{String.fromCharCode(97 + (j % 26))}.</span>
                <input
                  value={x}
                  onChange={(e) => {
                    const daftar = [...p.pilihan];
                    const lama = daftar[j];
                    daftar[j] = e.target.value;
                    ubah({ pilihan: daftar, kunci: p.kunci.map((k) => (k === lama ? e.target.value : k)) });
                  }}
                  maxLength={200}
                  aria-label={`Pilihan ${String.fromCharCode(97 + (j % 26))}`}
                  className={`${KELAS_ISIAN} min-w-0 flex-1`}
                />
                <button
                  type="button"
                  onClick={() => ubah({ pilihan: p.pilihan.filter((_, k) => k !== j), kunci: p.kunci.filter((k) => k !== x) })}
                  aria-label={`Hapus pilihan ${String.fromCharCode(97 + (j % 26))}`}
                  className="rounded-md px-2 py-1 text-meta text-zinc-500 hover:bg-zinc-100"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => ubah({ pilihan: [...p.pilihan, ''] })}
            className="mt-1 rounded-md px-2 py-1 text-meta font-medium text-brand-700 hover:bg-brand-50"
          >
            + Pilihan
          </button>
          <label className="mt-1 flex items-center gap-2 text-isi text-zinc-700">
            <input
              type="checkbox"
              checked={p.bentuk === 'PILIHAN_BANYAK'}
              onChange={(e) =>
                ubah({
                  bentuk: e.target.checked ? 'PILIHAN_BANYAK' : 'PILIHAN_SATU',
                  kunci: e.target.checked ? p.kunci : p.kunci.slice(0, 1),
                })
              }
            />
            Boleh memilih lebih dari satu
          </label>
        </div>
      )}

      {/* Kunci jawaban — hanya prescreening, hanya mode lewat aplikasi. Yang
          sudah ada TIDAK boleh hilang saat versi baru disimpan. */}
      {peran === 'PRESCREENING' && bisaBerkunci(p.bentuk) && (
        <div>
          <span className="block text-meta text-tinta-redup">
            Kunci jawaban (opsional, mode aplikasi saja). Hanya menghitung jawaban benar.
          </span>
          <div className="mt-1 flex flex-wrap gap-2">
            {pilihanKunci(p)
              .filter((x) => x.trim() !== '')
              .map((x) => (
                <label key={x} className="flex items-center gap-1.5 text-isi text-zinc-700">
                  <input
                    type={p.bentuk === 'PILIHAN_BANYAK' ? 'checkbox' : 'radio'}
                    name={`kunci-${p._id}`}
                    checked={p.kunci.includes(x)}
                    onChange={(e) =>
                      ubah({
                        kunci:
                          p.bentuk === 'PILIHAN_BANYAK'
                            ? e.target.checked
                              ? [...p.kunci, x]
                              : p.kunci.filter((k) => k !== x)
                            : [x],
                      })
                    }
                  />
                  {p.bentuk === 'YA_TIDAK' ? (x === 'YA' ? 'Ya' : 'Tidak') : x}
                </label>
              ))}
            {p.kunci.length > 0 && (
              <button type="button" onClick={() => ubah({ kunci: [] })} className="text-meta text-zinc-500 underline">
                Hapus kunci
              </button>
            )}
          </div>
        </div>
      )}

      {bisaBertautanBahan(peran, p.bentuk) && (
        <label className="block">
          <span className={`block ${KELAS_LABEL}`}>Link bahan untuk kandidat</span>
          <input
            value={p.tautanBahan ?? ''}
            onChange={(e) => ubah({ tautanBahan: e.target.value || null })}
            maxLength={500}
            inputMode="url"
            placeholder="https://docs.google.com/…"
            className={`${KELAS_ISIAN} mt-1 w-full`}
          />
          <span className="mt-1 block text-meta text-tinta-redup">
            Opsional. Link Google Drive, Docs, atau Sheets dengan akses “Siapa saja yang memiliki link”.
          </span>
        </label>
      )}

      <label className="block">
        <span className="text-meta text-tinta-redup">
          {peran === 'FORM' ? 'Keterangan untuk kandidat (opsional)' : 'Keterangan untuk kandidat (opsional, tampil di bawah pertanyaan)'}
        </span>
        <input
          value={p.hint ?? ''}
          onChange={(e) => ubah({ hint: e.target.value || null })}
          maxLength={400}
          className={`${KELAS_ISIAN} mt-1 w-full`}
        />
      </label>

      {peran === 'FORM' && <KotakSyarat p={p} pemicu={pemicuTersedia} ubah={ubah} judul={false} />}
      {peran === 'FORM' && <KotakTata p={p} ubah={ubah} judul={false} />}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
        <label className="flex items-center gap-2 text-isi text-zinc-700">
          <input type="checkbox" checked={p.wajib} onChange={(e) => ubah({ wajib: e.target.checked })} />
          Wajib dijawab
          {peran === 'PRESCREENING' && <span className="text-meta text-tinta-redup">berlaku untuk mode lewat aplikasi</span>}
        </label>
        <TombolKartu {...aksi} labelHapus="Hapus pertanyaan" />
      </div>
    </div>
  );
}
