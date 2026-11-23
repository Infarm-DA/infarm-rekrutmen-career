'use client';

import { KepalaModal } from './Modal';

/**
 * Potongan POLA JENDELA KERJA (disetujui pemilik 20 November 2026, putaran 3).
 *
 * Satu tempat untuk tujuh aturan pola, supaya jendela yang ditulis ulang tidak
 * masing-masing menyusun bentuknya sendiri — yang menulis sendiri suatu hari ada
 * satu yang tertinggal (alasan yang sama dengan kartu putih di `Modal`):
 *
 *  1. lebar baku 900px → `<Modal lebar="kerja">`; pratinjau pesan 1100px;
 *     penegasan kecil `lebar="kecil"` (520px) dengan kepala & kaki yang sama;
 *  2. judul pendek tanpa "&" dan tanpa angka; nama/jumlah + lowongan di baris
 *     kecil di bawahnya (`Kepala.sub`, atau `keterangan` pada `Modal`);
 *  3. `Bagian` bernomor: judul tebal 15px + paling banyak satu kalimat inti;
 *     keterangan lain lewat `Info` (ⓘ abu kecil) atau `Lipat`;
 *  4. pilihan yang akibatnya berbeda → `KartuPilih` berketerangan;
 *  5. `YangAkanTerjadi` di setiap jendela yang mengirim sesuatu (siapa menerima
 *     apa, termasuk salinan untuk HRD);
 *  6. satu tombol utama berlabel akibatnya; kalau mati → `SebabMati` (jingga);
 *  7. (halaman tes HP — bukan di sini).
 *
 * **GAYA = MOCKUP PEMILIK, persis** (putaran 5, 20 November 2026):
 * `perbaikan-putaran-3-2026-11-20/mockup/M-*.html`. Ukuran, jarak, dan warna di
 * berkas ini disalin dari sana; warnanya token `jendela-*` (`warna.ts`), bukan
 * `brand-*`/`zinc-*` lama — nilainya memang berbeda. Jangan "merapikan" ke
 * token lama: yang diminta jendela yang tidak terlihat beda dari mockupnya.
 */

/**
 * Daftar bagian bergaris pemisah (mockup): tiap anak berpadding 20px 28px dan
 * dipisah garis #eef1ef SELEBAR KARTU. Pakai sebagai pengganti pembungkus
 * `space-y-*` di dalam isi jendela berpadding 28px (`IsiModal`, `JendelaKerja`);
 * `-mx-7 -mt-5` menghapus padding isi supaya jarak dari kepala tetap 20px.
 *
 * Garisnya milik PEMBUNGKUS, bukan `Bagian`: belasan jendela memakai `Bagian`
 * di dalam susunannya sendiri, dan garis bawaan di `Bagian` akan menggandakan
 * garis/padding mereka. "Yang akan terjadi" ditaruh DI LUAR daftar ini (mockup:
 * tanpa garis di atasnya).
 */
export function DaftarBagian({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`-mx-7 -mt-5 divide-y divide-jendela-garis-bagian [&>*]:px-7 [&>*]:py-5 ${className}`}>{children}</div>
  );
}

/**
 * Pembungkus isi jendela yang susunannya bercabang (bagian bersyarat, kotak
 * peringatan di antara bagian): tiap `Bagian` anak langsung mendapat garis
 * pemisah selebar kartu di bawahnya (mockup). Dipakai bila `DaftarBagian`
 * tidak bisa membungkus bagian-bagiannya secara utuh.
 */
export const KELAS_ISI_BERBAGIAN =
  'space-y-5 [&>[data-bagian]]:-mx-7 [&>[data-bagian]]:border-b [&>[data-bagian]]:border-jendela-garis-bagian [&>[data-bagian]]:px-7 [&>[data-bagian]]:pb-5';

/** Satu bagian bernomor: judul tegas + satu kalimat inti. Garis pemisah: lihat `DaftarBagian`. */
export function Bagian({
  nomor,
  judul,
  inti,
  children,
  kanan,
  className = '',
}: {
  nomor?: number;
  judul: string;
  inti?: React.ReactNode;
  children?: React.ReactNode;
  /** Isian pendek SEBARIS dengan judul, rata kanan (mockup J01 "Link baru berlaku"). */
  kanan?: React.ReactNode;
  className?: string;
}) {
  const kepala = (
    <h3 className="m-0 flex items-center gap-2.5 text-[15px] font-semibold leading-[22px] text-jendela-teks">
        {nomor !== undefined && (
          <span className="inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-jendela-hijau-muda text-meta font-normal text-jendela-hijau">
            {nomor}
          </span>
        )}
        {judul}
      </h3>
  );
  return (
    <section data-bagian="" className={`min-w-0 ${className}`}>
      {kanan ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {kepala}
          <div className="flex flex-wrap items-center gap-3">{kanan}</div>
        </div>
      ) : (
        kepala
      )}
      {/* Mockup J01: 13px abu, menjorok 32px sejajar teks judul (bukan bulatan nomornya). */}
      {inti && <p className={`m-0 mt-1 text-isi text-jendela-abu ${nomor !== undefined ? 'pl-8' : ''}`}>{inti}</p>}
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}

/** Pilihan berbentuk kartu: judul + satu baris keterangan. Bungkus dengan `role="radiogroup"`. */
export function KartuPilih({
  aktif,
  mati,
  onPilih,
  judul,
  ket,
}: {
  aktif: boolean;
  mati?: boolean;
  onPilih: () => void;
  judul: string;
  ket?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={aktif}
      disabled={mati}
      onClick={onPilih}
      className={`flex items-start gap-2.5 rounded-[10px] text-left text-dasar text-jendela-teks transition disabled:cursor-not-allowed disabled:opacity-50 ${
        aktif
          ? 'border-2 border-jendela-hijau bg-jendela-kartu-aktif p-[11px]'
          : 'border border-jendela-garis-isian bg-white p-3 hover:border-jendela-radio'
      }`}
    >
      <BulatanPilih aktif={aktif} />
      <span className="min-w-0">
        <span className="block font-medium">{judul}</span>
        {ket && <span className="mt-0.5 block text-meta text-jendela-abu">{ket}</span>}
      </span>
    </button>
  );
}

/** Bulatan radio mockup: aktif = cincin hijau 5px berisi putih; kosong = garis 1,5px. */
export function BulatanPilih({ aktif, className = 'mt-0.5' }: { aktif: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`box-border h-4 w-4 shrink-0 rounded-full bg-white ${
        aktif ? 'border-[5px] border-jendela-hijau' : 'border-[1.5px] border-jendela-radio'
      } ${className}`}
    />
  );
}

/** Kotak centang mockup (18px, sudut 5px) — tampilan saja; input aslinya tetap milik pemanggil. */
export function KotakCentang({ aktif }: { aktif: boolean }) {
  return (
    <span
      aria-hidden
      className={`box-border inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] ${
        aktif ? 'bg-jendela-hijau text-white' : 'border-[1.5px] border-jendela-garis-centang bg-white'
      }`}
    >
      {aktif && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5 9-10" />
        </svg>
      )}
    </span>
  );
}

/** Kelas `<input type="checkbox">` gaya mockup (warna centang hijau mockup). */
export const KELAS_CENTANG_JENDELA = 'h-[18px] w-[18px] shrink-0 rounded-[5px] border-jendela-garis-centang accent-jendela-hijau';

/** Keterangan kecil abu-abu bertanda ⓘ. */
export function Info({ children, className = 'mt-2' }: { children: React.ReactNode; className?: string }) {
  return <p className={`${className} m-0 text-meta text-jendela-abu`}>ⓘ {children}</p>;
}

/** Lipatan untuk keterangan atau isian yang jarang dipakai. */
export function Lipat({ ringkas, terbuka, children }: { ringkas: React.ReactNode; terbuka?: boolean; children: React.ReactNode }) {
  return (
    <details className="group mt-3" open={terbuka}>
      <summary className="cursor-pointer list-none text-isi text-jendela-hijau underline hover:text-jendela-hijau-sentuh [&::-webkit-details-marker]:hidden">{ringkas}</summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

/**
 * Kotak "Yang akan terjadi": siapa menerima apa. Isi `children` dengan `<li>`.
 * Salinan untuk HRD (alamat pengirim / hrd@) WAJIB ikut disebut kalau ada.
 * Mockup: latar #f6f8f7, sudut 10px, padding 14px 16px, judul 14/600, isi 13px #3d4842.
 */
export function YangAkanTerjadi({
  children,
  judul = 'Yang akan terjadi',
  className = '',
}: {
  children: React.ReactNode;
  judul?: string;
  className?: string;
}) {
  return (
    <section className={`rounded-[10px] bg-jendela-latar px-4 py-3.5 ${className}`} aria-label={judul}>
      <p className="m-0 mb-2 text-dasar font-semibold text-jendela-teks">{judul}</p>
      <ul className="m-0 list-disc pl-[18px] text-isi leading-[1.7] text-jendela-isi">{children}</ul>
    </section>
  );
}

/** Sebab tombol utama mati — jingga & terlihat, bukan abu kecil. Taruh di kaki, di kiri tombol. */
export function SebabMati({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <span className="mr-auto text-isi font-medium text-jendela-kurang" role="status">
      {children}
    </span>
  );
}

/** Kepala jendela kerja — sama dengan `KepalaModal` (gaya mockup ada di sana). */
export function Kepala({ judul, sub, tutup }: { judul: string; sub?: React.ReactNode; tutup: () => void }) {
  return <KepalaModal judul={judul} keterangan={sub} tutup={tutup} />;
}

/** Kaki jendela kerja: tombol kanan; `SebabMati`/kemajuan di kiri (`mr-auto`). */
export function Kaki({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-jendela-garis-kepala bg-white px-7 py-3.5">
      {children}
    </div>
  );
}

/**
 * Tombol pop-up (mockup): tinggi 40, padding 0 18px, sudut 8, 14/500.
 * utama = hijau mockup #17703c; sekunder = putih bergaris #cfd6d2;
 * bahaya = merah #b42318 (tindakan menolak); bahayaGaris = tulisan merah bergaris;
 * cadangan = oranye (amber-500, tulisan gelap; sejak 23 November 2026 — satu warna dengan lencana Cadangan).
 */
export type VarianTombolJendela = 'utama' | 'sekunder' | 'bahaya' | 'bahayaGaris' | 'cadangan' | 'cadanganGaris';
const VARIAN_JENDELA: Record<VarianTombolJendela, string> = {
  utama:
    'border-jendela-hijau bg-jendela-hijau text-white hover:border-jendela-hijau-sentuh hover:bg-jendela-hijau-sentuh hover:text-white',
  sekunder: 'border-jendela-garis-isian bg-white text-jendela-teks hover:bg-jendela-latar hover:text-jendela-teks',
  bahaya: 'border-jendela-merah bg-jendela-merah text-white hover:brightness-95 hover:text-white',
  bahayaGaris: 'border-jendela-garis-isian bg-white text-jendela-merah hover:bg-jendela-latar hover:text-jendela-merah',
  cadangan: 'border-amber-500 bg-amber-500 text-amber-950 hover:border-amber-400 hover:bg-amber-400 hover:text-amber-950',
  cadanganGaris: 'border-amber-400 bg-white text-amber-800 hover:bg-amber-50 hover:text-amber-800',
};
export function tombolJendela(varian: VarianTombolJendela = 'sekunder', tambahan = ''): string {
  return `inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-[18px] text-dasar font-medium no-underline transition disabled:cursor-not-allowed disabled:opacity-45 ${VARIAN_JENDELA[varian]} ${tambahan}`.trim();
}

/** Tombol kecil di dalam isi jendela (mis. "Tambah penilai ↗"): tinggi 36. */
export function tombolJendelaKecil(varian: VarianTombolJendela = 'sekunder', tambahan = ''): string {
  return tombolJendela(varian, `!h-9 !px-3.5 ${tambahan}`);
}

/** Tautan di dalam jendela: hijau mockup, bergaris bawah (mockup memakai gaya tautan bawaan peramban), 13px. */
export const KELAS_TAUTAN_JENDELA = 'text-isi text-jendela-hijau underline hover:text-jendela-hijau-sentuh';

/** Tautan merah (mis. "Cabut"). */
export const KELAS_TAUTAN_MERAH_JENDELA = 'text-isi text-jendela-merah underline';

/** Label isian: 12px abu DI ATAS isian (mockup), bukan huruf kapital. */
export const KELAS_LABEL_JENDELA = 'mb-1.5 block text-meta text-jendela-abu';

/** Isian pola B: tinggi 40px, sudut 8px, garis #cfd6d2, 14px. Untuk input & select. */
export const KELAS_ISIAN_JENDELA =
  'h-10 rounded-lg border border-jendela-garis-isian bg-white px-3 text-dasar text-jendela-teks outline-none transition placeholder:text-jendela-samar focus:border-jendela-hijau focus:ring-2 focus:ring-jendela-hijau-muda disabled:bg-jendela-latar';

/** Textarea pola B: sama dengan isian, tinggi bebas. */
export const KELAS_AREA_JENDELA =
  'rounded-lg border border-jendela-garis-isian bg-white px-3 py-2.5 text-dasar text-jendela-teks outline-none transition placeholder:text-jendela-samar focus:border-jendela-hijau focus:ring-2 focus:ring-jendela-hijau-muda disabled:bg-jendela-latar';

/** Garis jingga 1,5px untuk isian wajib yang masih kosong — HANYA sesudah disentuh / tombol utama ditekan. */
export const KELAS_ISIAN_KURANG = '!border-[1.5px] !border-jendela-kurang';

/** Kartu pilihan pola B: 3 kolom sama lebar (1 kolom di HP). */
export const KELAS_KISI_KARTU = 'grid gap-2.5 sm:grid-cols-3';

/** Kartu baca (user, pesan, daftar tes): garis #dfe4e1, sudut 12px. */
export const KELAS_KARTU_JENDELA = 'rounded-xl border border-jendela-garis-kartu bg-white';

/** Pil/lencana hijau di jendela (mis. nama tes): 12px, latar #e8f4ec, teks #17703c. */
export const KELAS_PIL_JENDELA =
  'inline-flex items-center rounded-full bg-jendela-hijau-muda px-2.5 py-1 text-meta font-medium text-jendela-hijau';

/** Lencana amber di jendela (mis. "Tidak hadir"). */
/** Lencana netral di jendela (mis. "Sudah lewat"). */
export const KELAS_PIL_NETRAL_JENDELA =
  'inline-flex items-center rounded-full bg-jendela-inisial px-2.5 py-[3px] text-meta font-medium text-jendela-abu';

export const KELAS_PIL_AMBER_JENDELA =
  'inline-flex items-center rounded-full bg-jendela-amber-muda px-2.5 py-[3px] text-meta font-medium text-jendela-amber-tua';

/**
 * Keadaan kosong (mis. lowongan belum punya penilai/user): kotak garis putus,
 * judul, satu kalimat, satu tautan ke Pengaturan lowongan di tab baru.
 */
export function KotakKosong({ judul, ket, tautan, teksTautan }: { judul: string; ket: React.ReactNode; tautan: string; teksTautan: string }) {
  return (
    // Mendatar seperti mockup J01/J08 (tombol di kanan); turun ke bawah di layar sempit.
    <div className="flex flex-col gap-3.5 rounded-[10px] border border-dashed border-jendela-garis-isian px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-auto">
        <p className="m-0 text-dasar font-medium text-jendela-teks">{judul}</p>
        <p className="m-0 mt-[3px] text-meta text-jendela-abu">{ket}</p>
      </div>
      <a href={tautan} target="_blank" rel="noopener" className={tombolJendelaKecil('sekunder', 'shrink-0 self-start sm:self-center')}>
        {teksTautan} ↗
      </a>
    </div>
  );
}

/** Baris pilihan bertanda chip (mis. "Besok 09.00", "7 hari"): pilih cepat, bukan pengganti isian. */
export function ChipCepat({
  pilihan,
  onPilih,
  label = null,
}: {
  pilihan: { kunci: string; teks: string; aktif?: boolean }[];
  onPilih: (kunci: string) => void;
  /** Tulisan abu di depan chip (mockup J08: "Cepat:"). */
  label?: string | null;
}) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-meta">
      {label && <span className="text-jendela-abu">{label}</span>}
      {pilihan.map((p) => (
        <button
          key={p.kunci}
          type="button"
          onClick={() => onPilih(p.kunci)}
          aria-pressed={p.aktif ?? false}
          className={`rounded-full border px-3 py-1 text-meta transition ${
            p.aktif
              ? 'border-jendela-hijau bg-jendela-hijau-muda text-jendela-hijau'
              : 'border-jendela-garis-isian bg-white text-jendela-teks hover:border-jendela-radio'
          }`}
        >
          {p.teks}
        </button>
      ))}
    </div>
  );
}

/**
 * Segmen (mis. Offline | Online) gaya mockup: bingkai garis 40px, pilihan aktif
 * berlatar #e8f4ec dengan teks #17703c.
 */
export function SegmenJendela<K extends string>({
  pilihan,
  nilai,
  onPilih,
  label,
}: {
  pilihan: { kunci: K; teks: string; mati?: boolean; title?: string }[];
  nilai: K;
  onPilih: (kunci: K) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="box-border inline-flex h-10 gap-0.5 rounded-lg border border-jendela-garis-isian bg-white p-[3px]">
      {pilihan.map((p) => {
        const aktif = p.kunci === nilai;
        return (
          <button
            key={p.kunci}
            type="button"
            aria-pressed={aktif}
            disabled={p.mati}
            title={p.title}
            onClick={() => onPilih(p.kunci)}
            className={`flex items-center rounded-md px-3.5 text-dasar transition disabled:cursor-not-allowed disabled:opacity-45 ${
              aktif ? 'bg-jendela-hijau-muda font-medium text-jendela-hijau' : 'text-jendela-abu hover:text-jendela-teks'
            }`}
          >
            {p.teks}
          </button>
        );
      })}
    </div>
  );
}
