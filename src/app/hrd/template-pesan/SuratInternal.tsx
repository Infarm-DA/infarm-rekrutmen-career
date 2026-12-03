'use client';

import { Fragment, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { KotakHanyaAdmin } from './TemplateBacaSaja';
import {
  BAWAAN_SURAT,
  BIDANG,
  KALIMAT_LEMBAR,
  PENANDA_SURAT,
  periksaTemplateSurat,
  susunSuratBatal,
  susunSuratHasil,
  susunSuratJadwal,
  type JenisSuratInternal,
  type TemplateSurat,
} from '@/lib/surat-internal';

/**
 * Template pesan → Surat internal (3 Desember 2026). Tampilan PERSIS mockup
 * `mockup-fitur-berikutnya/SuratJadwal`, `SuratBatal`, `SuratHasil`: bidang dengan
 * penanda berwarna (hijau = diisi aplikasi, kuning = wajib & isinya terkunci),
 * legenda penanda, dan contoh hasil. Admin: "Ubah surat" → isian teks + Batal / Simpan;
 * pemeriksa `periksaTemplateSurat()` sama dengan route (penanda wajib hilang ditolak).
 * Belum disimpan = "bawaan aplikasi" (bunyi surat sekarang, tidak disalin ke database).
 */
export const SURAT: { kunci: JenisSuratInternal; alamat: string; judul: string; ket: string; contoh: string }[] = [
  {
    kunci: 'JADWAL_INTERNAL',
    alamat: 'jadwal',
    judul: 'Jadwal interview untuk penilai & HRD',
    ket: 'Email + undangan kalender ke setiap penilai yang dicentang dan ke kotak HRD. Hanya admin yang bisa mengubah.',
    contoh: 'Contoh hasil (untuk penilai)',
  },
  {
    kunci: 'PEMBATALAN_INTERVIEW',
    alamat: 'batal',
    judul: 'Pembatalan interview',
    ket: 'Ke penilai & HRD saat kandidat keluar dari tab Interview sebelum interviewnya (Cadangkan, Tidak lolos, Mengundurkan diri). Acaranya terhapus dari kalender. Kandidat tidak dikirimi.',
    contoh: 'Contoh hasil',
  },
  {
    kunci: 'HASIL_KE_USER',
    alamat: 'hasil',
    judul: 'Hasil tes ke user',
    ket: 'Ke user peminta lewat "Kirim hasil ke user". Kiriman berikutnya memakai link yang sama dan menyebut hasil yang baru.',
    contoh: 'Contoh hasil (kiriman pertama)',
  },
];

const PN = 'rounded-md bg-jendela-hijau-muda px-1.5 py-px font-mono text-meta text-jendela-hijau';
const PK = 'rounded-md bg-amber-100 px-1.5 py-px font-mono text-meta text-amber-800';
const KOTAK = 'box-border w-full rounded-lg border border-jendela-garis-isian bg-white px-3 py-2.5 text-dasar leading-relaxed text-jendela-teks';
const LABEL = 'mb-1.5 block text-meta text-jendela-abu';

/** Teks template dengan penanda berwarna (mode baca). */
function TeksBerpenanda({ jenis, teks }: { jenis: JenisSuratInternal; teks: string }) {
  const wajib = new Set(PENANDA_SURAT[jenis].filter((p) => p.wajib).map((p) => p.kunci));
  const potong = teks.split(/(\{\{\s*[a-z_]+\s*\}\})/g);
  return (
    <>
      {potong.map((x, i) => {
        const m = /^\{\{\s*([a-z_]+)\s*\}\}$/.exec(x);
        if (!m) return <Fragment key={i}>{x}</Fragment>;
        return (
          <span key={i} className={wajib.has(m[1]) ? PK : PN}>
            {`{{${m[1]}}}`}
          </span>
        );
      })}
    </>
  );
}

/** Contoh hasil — data contoh persis mockup, dirender penyusun yang SAMA dengan surat sungguhan. */
function contohHasil(jenis: JenisSuratInternal, t: TemplateSurat): string {
  if (jenis === 'JADWAL_INTERNAL') {
    return susunSuratJadwal(
      {
        namaKandidat: '[Nama kandidat]',
        posisi: '[Posisi]',
        waktu: '[Hari, tanggal] pukul 09.00 WIB',
        menit: 60,
        lokasi: '[Tempat]',
        pewawancara: null,
        catatan: null,
        perubahan: false,
        jadwalLama: null,
        keKandidat: true,
        tautan: ['Lembar kandidat berisi hasil tes dan tempat Anda menilai sesudah interview:', '', '[tautan Lembar]', '', KALIMAT_LEMBAR],
      },
      t,
    ).teks;
  }
  if (jenis === 'PEMBATALAN_INTERVIEW') {
    return susunSuratBatal({ namaKandidat: '[Nama kandidat]', posisi: '[Posisi]', waktu: '[Hari, tanggal] pukul 09.00 WIB', lokasi: '[Tempat]' }, t).teks;
  }
  return susunSuratHasil(
    {
      namaUser: '[Nama user]',
      namaKandidat: '[Nama kandidat]',
      posisi: '[Posisi]',
      link: '[link /u]',
      batas: '[tanggal, jam]',
      ikutProses: false,
      bagian: ['Hasil psikotes'],
      bagianBaru: [],
      peringatan: '[kalimat cara membaca angka — disusun aplikasi]',
    },
    t,
  ).teks;
}

export function SuratInternalManager({
  aktif,
  tersimpan,
  bolehUbah,
}: {
  aktif: JenisSuratInternal;
  tersimpan: Record<JenisSuratInternal, { template: TemplateSurat | null; terakhir: string | null }>;
  bolehUbah: boolean;
}) {
  const s = SURAT.find((x) => x.kunci === aktif)!;
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Surat internal" className="flex flex-wrap gap-2">
        {SURAT.map((x) => (
          <Link
            key={x.kunci}
            href={`/hrd/template-pesan?tab=surat-internal&surat=${x.alamat}`}
            aria-current={x.kunci === aktif ? 'page' : undefined}
            className={`rounded-full border px-3 py-1.5 text-meta no-underline ${
              x.kunci === aktif ? 'border-jendela-hijau bg-jendela-hijau-muda font-semibold text-jendela-hijau' : 'border-jendela-garis-isian bg-white text-jendela-teks'
            }`}
          >
            {x.judul}
          </Link>
        ))}
      </nav>
      <KartuSurat key={`${aktif}|${JSON.stringify(tersimpan[aktif].template)}`} surat={s} isi={tersimpan[aktif]} bolehUbah={bolehUbah} />
    </div>
  );
}

function KartuSurat({
  surat,
  isi,
  bolehUbah,
}: {
  surat: (typeof SURAT)[number];
  isi: { template: TemplateSurat | null; terakhir: string | null };
  bolehUbah: boolean;
}) {
  const router = useRouter();
  const jenis = surat.kunci;
  const berlaku = isi.template ?? BAWAAN_SURAT[jenis];
  const [ubah, setUbah] = useState(false);
  const [draf, setDraf] = useState<TemplateSurat>(berlaku);
  const [sedang, setSedang] = useState(false);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const cek = periksaTemplateSurat(jenis, draf);
  const galat = cek.ok ? {} : cek.galat;
  const tampil = ubah ? draf : berlaku;
  const contoh = useMemo(() => contohHasil(jenis, cek.ok && ubah ? cek.nilai : berlaku), [jenis, cek, ubah, berlaku]);
  const bidang = BIDANG[jenis];
  const kecil = bidang.filter((b) => b.kunci !== 'isi');

  async function simpan() {
    setSedang(true);
    setGalatServer(null);
    const res = await fetch('/api/hrd/surat-internal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jenis, template: draf }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSedang(false);
    if (!res?.ok) {
      setGalatServer((json as { message?: string }).message ?? 'Gagal menyimpan. Coba lagi.');
      return;
    }
    setUbah(false);
    router.refresh();
  }

  const kotakBidang = (k: (typeof bidang)[number]) => (
    <div key={k.kunci}>
      <span className={LABEL}>{k.label}</span>
      {ubah ? (
        <>
          <textarea
            aria-label={k.label}
            value={draf[k.kunci] ?? ''}
            rows={k.baris}
            onChange={(e) => (setGalatServer(null), setDraf({ ...draf, [k.kunci]: e.target.value }))}
            className={`${KOTAK} font-mono text-isi ${galat[k.kunci] ? '!border-rose-600' : ''}`}
          />
          {galat[k.kunci] && <p className="m-0 mt-1 text-meta text-jendela-merah">{galat[k.kunci]}</p>}
        </>
      ) : (
        <div className={`${KOTAK} whitespace-pre-wrap`} data-bidang={k.kunci}>
          <TeksBerpenanda jenis={jenis} teks={tampil[k.kunci] ?? ''} />
        </div>
      )}
    </div>
  );

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-jendela-garis-kepala bg-white px-6 py-5 shadow">
      {/* HRD biasa (putaran 3, mockup TemplateHrdBiasa): kotak bergembok yang sama dengan jenis admin lain. */}
      {!bolehUbah && <KotakHanyaAdmin />}
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <p className="m-0 text-meta text-jendela-abu">Template pesan → Surat internal</p>
          <h2 className="m-0 mt-1 font-sans text-[18px] font-semibold text-jendela-teks">{surat.judul}</h2>
          <p className="m-0 mt-1 text-isi text-jendela-abu">{surat.ket}</p>
        </div>
        {bolehUbah && !ubah && (
          <button
            type="button"
            onClick={() => (setDraf(berlaku), setUbah(true))}
            className="rounded-lg border border-jendela-garis-tutup bg-white px-3 py-1.5 text-isi text-jendela-teks transition hover:bg-jendela-latar"
          >
            Ubah surat
          </button>
        )}
      </div>
      {kecil.length > 1 ? <div className="grid grid-cols-2 gap-x-4 gap-y-2">{kecil.map(kotakBidang)}</div> : kecil.map(kotakBidang)}
      {bidang.filter((b) => b.kunci === 'isi').map(kotakBidang)}
      <div className="flex flex-col gap-1.5 text-isi text-zinc-700">
        <span className={LABEL}>Penanda</span>
        {PENANDA_SURAT[jenis].map((p, i, semua) => {
          // Mockup SuratHasil: {{kandidat}} & {{nama_user}} satu baris, dipisah " · ".
          if (jenis === 'HASIL_KE_USER' && p.kunci === 'nama_user') return null;
          const ikut = jenis === 'HASIL_KE_USER' && p.kunci === 'kandidat' ? semua.find((x) => x.kunci === 'nama_user') : null;
          return (
            <span key={p.kunci} data-urut={i}>
              <span className={p.wajib ? PK : PN}>{`{{${p.kunci}}}`}</span>{' '}
              {p.wajib ? (
                <>
                  <strong className="font-semibold">{p.terkunci ? 'wajib, isinya terkunci' : 'wajib'}</strong> — {p.keterangan}
                </>
              ) : (
                p.keterangan
              )}
              {ikut && (
                <>
                  {' · '}
                  <span className={PN}>{`{{${ikut.kunci}}}`}</span> {ikut.keterangan}
                </>
              )}
            </span>
          );
        })}
        {jenis === 'PEMBATALAN_INTERVIEW' && <span>Alasan kandidat keluar sengaja tidak punya penanda: itu catatan internal HRD.</span>}
      </div>
      <div>
        <span className={LABEL}>{surat.contoh}</span>
        <div className="whitespace-pre-line rounded-lg bg-zinc-100 px-4 py-3 text-isi leading-relaxed text-zinc-700">{contoh}</div>
      </div>
      {ubah ? (
        <div className="-mx-6 -mb-5 flex items-center gap-3 border-t border-jendela-garis-kepala bg-zinc-50 px-6 py-3">
          <span className="flex-1 text-meta text-jendela-merah">{galatServer}</span>
          <button
            type="button"
            onClick={() => (setUbah(false), setGalatServer(null))}
            disabled={sedang}
            className="rounded-lg border border-zinc-300 bg-white px-4 py-[9px] text-isi text-jendela-teks transition hover:bg-zinc-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => void simpan()}
            disabled={sedang || !cek.ok}
            className="rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-45"
          >
            {sedang ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      ) : (
        <p className="m-0 text-meta text-jendela-abu">{isi.terakhir ? `Terakhir diubah ${isi.terakhir}` : 'Bawaan aplikasi — belum pernah diubah.'}</p>
      )}
    </section>
  );
}
