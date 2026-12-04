'use client';

import { Fragment, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Kartu } from '../_ui/Kartu';
import { KELAS_JUDUL_BAGIAN_S05 } from '../_ui/PolaHalaman';
import { Lencana } from '../_ui/Lencana';
import { SaklarSegmen } from '../_ui/SaklarSegmen';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { PenyuntingPesan, type PenyuntingPesanRef } from '../_ui/PenyuntingPesan';
import { TeksBerformat } from '../_ui/TeksBerformat';
import { KotakHanyaAdmin } from './TemplateBacaSaja';
import {
  BAWAAN_SURAT,
  KALIMAT_LEMBAR,
  PENANDA_SURAT,
  periksaTemplateSurat,
  susunSuratBatal,
  susunSuratHasil,
  susunSuratJadwal,
  VERSI_SURAT,
  type JenisSuratInternal,
  type KunciVersiSurat,
  type TemplateSurat,
} from '@/lib/surat-internal';

/**
 * Template pesan → Surat internal — tampilan penyunting template (putaran 4, mockup
 * `SuratInternalTemplate` & `SuratInternalPenanda`): Perihal email · Sisipkan: ·
 * bilah Tebal/Miring · kotak isi · Pemeriksaan sebelum disimpan · Simpan; Pratinjau
 * berlatar hijau DI SAMPING seperti template lain (uji Preview 21). Tiga surat lewat tombol bulat di atas kartu; Jadwal
 * punya saklar "Jadwal baru | Jadwal berubah" (tiap versi perihal + isi lengkap).
 * Penanda kuning = wajib; hilang → baris merah + Simpan mati (route juga menolak,
 * pemeriksa `periksaTemplateSurat()` yang sama). Keterangan penanda = tooltip tombol.
 * Admin saja; HRD biasa membaca (kotak bergembok, putaran 3).
 */
export const SURAT: { kunci: JenisSuratInternal; alamat: string; judul: string; ket: string; pratinjau: string; catatanPratinjau: string }[] = [
  {
    kunci: 'JADWAL_INTERNAL',
    alamat: 'jadwal',
    judul: 'Jadwal interview untuk penilai & HRD',
    ket: 'Email + undangan kalender ke setiap penilai yang dicentang dan ke kotak HRD. "Jadwal berubah" dipakai saat interview dijadwalkan ulang.',
    pratinjau: 'Pratinjau — surat untuk penilai',
    catatanPratinjau: 'Pratinjau memakai contoh. Penilai tanpa catatan jadwal: baris catatan tidak muncul.',
  },
  {
    kunci: 'PEMBATALAN_INTERVIEW',
    alamat: 'batal',
    judul: 'Pembatalan interview',
    ket: 'Ke penilai & HRD saat kandidat keluar dari tab Interview sebelum interviewnya (Cadangkan, Tidak lolos, Mengundurkan diri). Acaranya terhapus dari kalender. Kandidat tidak dikirimi.',
    pratinjau: 'Pratinjau — surat pembatalan',
    catatanPratinjau: 'Pratinjau memakai contoh. Alasan kandidat keluar sengaja tidak punya penanda: itu catatan internal HRD.',
  },
  {
    kunci: 'HASIL_KE_USER',
    alamat: 'hasil',
    judul: 'Hasil tes ke user',
    ket: 'Ke user peminta lewat "Kirim hasil ke user". Kiriman berikutnya memakai link yang sama dan menyebut hasil yang baru.',
    pratinjau: 'Pratinjau — kiriman pertama',
    catatanPratinjau: 'Pratinjau memakai contoh. Kiriman susulan menyebut hasil yang baru saja.',
  },
];

/** "Penanda kuning wajib ada; isinya disusun aplikasi (…)" — isi kurung per surat. */
const ISI_WAJIB: Record<JenisSuratInternal, string> = {
  JADWAL_INTERNAL: 'rincian jadwal, tautan Lembar + kalimat keamanannya',
  PEMBATALAN_INTERVIEW: 'rincian interview yang dibatalkan',
  HASIL_KE_USER: 'daftar hasil, link, cara membaca angka, kalimat kerahasiaan',
};

const labelBagian = 'text-meta font-semibold text-jendela-abu';
const CHIP = 'rounded-md border px-2 py-[3px] font-mono text-meta';
const CHIP_BIASA = `${CHIP} border-zinc-300 bg-white text-tinta hover:bg-zinc-50`;
const CHIP_WAJIB = `${CHIP} border-amber-300 bg-amber-100 text-amber-800 hover:bg-amber-200`;

/** `{{penanda}}` di kalimat pemeriksaan → `<code>`. */
function KalimatPenanda({ teks }: { teks: string }) {
  return (
    <>
      {teks.split(/(\{\{[a-z_]+\}\})/g).map((x, i) =>
        /^\{\{[a-z_]+\}\}$/.test(x) ? (
          <code key={i} className="font-mono text-[0.95em]">
            {x}
          </code>
        ) : (
          <Fragment key={i}>{x}</Fragment>
        ),
      )}
    </>
  );
}

/** Teks template dengan penanda berwarna (HRD biasa: baca saja). */
function TeksBerpenanda({ jenis, teks }: { jenis: JenisSuratInternal; teks: string }) {
  const wajib = new Set(PENANDA_SURAT[jenis].filter((p) => p.wajib).map((p) => p.kunci));
  return (
    <>
      {teks.split(/(\{\{\s*[a-z_]+\s*\}\})/g).map((x, i) => {
        const m = /^\{\{\s*([a-z_]+)\s*\}\}$/.exec(x);
        if (!m) return <Fragment key={i}>{x}</Fragment>;
        return (
          <span key={i} className={wajib.has(m[1]) ? 'rounded bg-amber-100 px-1 font-mono text-meta text-amber-800' : 'rounded bg-zinc-100 px-1 font-mono text-meta text-tinta'}>
            {`{{${m[1]}}}`}
          </span>
        );
      })}
    </>
  );
}

/** Pratinjau — data contoh, dirender penyusun yang SAMA dengan surat sungguhan. */
function contohSurat(jenis: JenisSuratInternal, versi: KunciVersiSurat, t: TemplateSurat): { perihal: string; teks: string } {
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
        perubahan: versi === 'berubah',
        jadwalLama: versi === 'berubah' ? '[Hari, tanggal lama] pukul 13.00 WIB' : null,
        keKandidat: true,
        tautan: ['Lembar kandidat berisi hasil tes dan tempat Anda menilai sesudah interview:', '', '[tautan Lembar]', '', KALIMAT_LEMBAR],
      },
      t,
    );
  }
  if (jenis === 'PEMBATALAN_INTERVIEW') {
    return susunSuratBatal({ namaKandidat: '[Nama kandidat]', posisi: '[Posisi]', waktu: '[Hari, tanggal] pukul 09.00 WIB', lokasi: '[Tempat]' }, t);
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
  );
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
    <div className="flex flex-col gap-3">
      <nav aria-label="Surat internal" className="flex flex-wrap gap-2">
        {SURAT.map((x) => (
          <Link
            key={x.kunci}
            href={`/hrd/template-pesan?tab=surat-internal&surat=${x.alamat}`}
            aria-current={x.kunci === aktif ? 'page' : undefined}
            className={`rounded-full border px-3 py-1.5 text-isi no-underline ${
              x.kunci === aktif ? 'border-jendela-hijau bg-jendela-hijau-muda font-semibold text-jendela-hijau' : 'border-zinc-300 bg-white text-jendela-teks'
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
  const daftarVersi = VERSI_SURAT[jenis];
  const berlaku = isi.template ?? BAWAAN_SURAT[jenis];
  const [versiKunci, setVersiKunci] = useState<KunciVersiSurat>(daftarVersi[0].kunci);
  const [draf, setDraf] = useState<TemplateSurat>(berlaku);
  const [sedang, setSedang] = useState(false);
  const [kabar, setKabar] = useState<{ ok: boolean; teks: string } | null>(null);
  const kotak = useRef<PenyuntingPesanRef>(null);

  const versi = daftarVersi.find((v) => v.kunci === versiKunci)!;
  const cek = periksaTemplateSurat(jenis, draf);
  const iniVersi = cek.perVersi[versi.kunci];
  const versiLain = daftarVersi.filter((v) => v.kunci !== versi.kunci && cek.perVersi[v.kunci].tolak.length > 0);
  const berubah = JSON.stringify(periksaTemplateSurat(jenis, draf).nilai) !== JSON.stringify(periksaTemplateSurat(jenis, berlaku).nilai);
  const contoh = useMemo(() => contohSurat(jenis, versi.kunci, draf), [jenis, versi.kunci, draf]);
  const penanda = versi.penanda.map((k) => PENANDA_SURAT[jenis].find((p) => p.kunci === k)!);
  const masalah = iniVersi.tolak.length;

  async function simpan() {
    setSedang(true);
    setKabar(null);
    const res = await fetch('/api/hrd/surat-internal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jenis, template: draf }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSedang(false);
    if (!res?.ok) {
      setKabar({ ok: false, teks: (json as { message?: string }).message ?? 'Gagal menyimpan. Coba lagi.' });
      return;
    }
    setKabar({ ok: true, teks: 'Tersimpan. Surat berikutnya memakai bunyi ini.' });
    router.refresh();
  }

  return (
    // Tata letak SAMA dengan template lain (PenyuntingTemplate, uji Preview 21):
    // penyunting kiri, pratinjau berlatar hijau DI SAMPING (lengket), kelas yang sama
    // persis supaya di setiap lebar layar perilakunya sama.
    <div className="grid items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]" data-tata-letak="template">
      <Kartu className="flex flex-col gap-3.5 p-5">
        {!bolehUbah && <KotakHanyaAdmin />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={KELAS_JUDUL_BAGIAN_S05}>Surat internal — {surat.judul}</h2>
          <span className="flex items-center gap-2">
            {daftarVersi.length > 1 && (
              <SaklarSegmen
                label="Versi surat"
                nilai={versiKunci}
                onPilih={(k) => (setVersiKunci(k), setKabar(null))}
                pilihan={daftarVersi.map((v) => ({ kunci: v.kunci, teks: v.label }))}
              />
            )}
            <Lencana nada="hijau">Email</Lencana>
          </span>
        </div>
        <p className="-mt-1.5 text-isi text-jendela-abu">{surat.ket}</p>

        <label className="block">
          <span className={labelBagian}>Perihal email</span>
          {bolehUbah ? (
            <input
              aria-label="Perihal email"
              value={draf[versi.perihal] ?? ''}
              onChange={(e) => (setKabar(null), setDraf({ ...draf, [versi.perihal]: e.target.value }))}
              className={`${KELAS_ISIAN} mt-1.5 w-full`}
            />
          ) : (
            <div className={`${KELAS_ISIAN} mt-1.5 w-full`}>
              <TeksBerpenanda jenis={jenis} teks={berlaku[versi.perihal] ?? ''} />
            </div>
          )}
        </label>

        {bolehUbah ? (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-meta text-tinta-redup">Sisipkan:</span>
              {penanda.map((p) => (
                <button
                  key={p.kunci}
                  type="button"
                  title={p.keterangan}
                  data-wajib={p.wajib ? '1' : undefined}
                  // Fokus tetap di penyunting, supaya chip masuk di posisi kursor.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => kotak.current?.sisipkanPenanda(p.kunci)}
                  className={p.wajib ? CHIP_WAJIB : CHIP_BIASA}
                >
                  {`{{${p.kunci}}}`}
                </button>
              ))}
            </div>
            <PenyuntingPesan
              key={`${jenis}|${versi.kunci}`}
              ref={kotak}
              label="Isi surat"
              nilai={draf[versi.isi] ?? ''}
              ubah={(teks) => (setKabar(null), setDraf((d) => ({ ...d, [versi.isi]: teks })))}
              baris={Math.min(22, Math.max(10, (draf[versi.isi] ?? '').split('\n').length + 2))}
              keteranganGaya="Tebal & miring ikut terkirim di email."
            />
          </>
        ) : (
          <div className="whitespace-pre-wrap rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-isi leading-5 text-tinta" data-isi-surat>
            <TeksBerpenanda jenis={jenis} teks={berlaku[versi.isi] ?? ''} />
          </div>
        )}
        <p className="-mt-1.5 text-meta text-jendela-abu">
          Penanda kuning wajib ada; isinya disusun aplikasi ({ISI_WAJIB[jenis]}) dan tidak bisa diubah dari sini.
        </p>

        {bolehUbah && (
          <>
            <div>
              <p className={labelBagian}>Pemeriksaan sebelum disimpan</p>
              <ul className="mt-1.5 space-y-1.5">
                {iniVersi.terpenuhi.map((m) => (
                  <li key={`v${m}`} className="flex gap-2.5 px-3 py-1 text-isi text-tinta">
                    <span aria-hidden="true" className="font-bold text-brand-600">
                      ✓
                    </span>
                    {/* Ada masalah: cukup "{{x}} ada." (mockup SuratInternalPenanda). */}
                    <span>
                      <KalimatPenanda teks={masalah > 0 ? `${m.split(' — ')[0]}.` : m} />
                    </span>
                  </li>
                ))}
                {iniVersi.tolak.map((m) => (
                  <li key={`x${m}`} className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2 text-isi text-rose-800">
                    <span aria-hidden="true" className="font-bold">
                      ✕
                    </span>
                    <span>
                      <KalimatPenanda teks={m} /> <strong>Tidak bisa disimpan</strong> sampai dibetulkan.
                    </span>
                  </li>
                ))}
                {versiLain.map((v) => (
                  <li key={`l${v.kunci}`} className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2 text-isi text-rose-800">
                    <span aria-hidden="true" className="font-bold">
                      ✕
                    </span>
                    <span>
                      Versi &ldquo;{v.label}&rdquo; juga perlu dibetulkan ({cek.perVersi[v.kunci].tolak.length} masalah). <strong>Tidak bisa disimpan</strong>{' '}
                      sampai dibetulkan.
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            {kabar && (
              <p className={`rounded-xl px-3 py-2 text-meta ${kabar.ok ? 'bg-brand-50 text-brand-800' : 'bg-rose-50 text-rose-800'}`} role="status">
                {kabar.teks}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
              <div className="text-meta text-jendela-abu">
                <p className="m-0">{masalah + versiLain.length > 0 ? `${masalah + versiLain.length} masalah` : 'Lolos pemeriksaan'}</p>
                <p className="m-0">{isi.terakhir ? `Terakhir diubah ${isi.terakhir}` : 'Bawaan aplikasi — belum pernah diubah.'}</p>
              </div>
              <button
                type="button"
                disabled={sedang || !cek.ok || (Boolean(isi.template) && !berubah)}
                onClick={() => void simpan()}
                className={kelasTombol('utama')}
              >
                {sedang ? 'Menyimpan…' : 'Simpan'}
              </button>
            </div>
          </>
        )}
        {!bolehUbah && (
          <p className="m-0 text-meta text-jendela-abu">{isi.terakhir ? `Terakhir diubah ${isi.terakhir}` : 'Bawaan aplikasi — belum pernah diubah.'}</p>
        )}
      </Kartu>

      <Kartu className="h-fit !bg-jendela-hijau-muda p-5 2xl:sticky 2xl:top-20">
        <p className={labelBagian}>{surat.pratinjau}</p>
        <p className="mt-2 text-isi">
          <span className="text-meta text-tinta-redup">Perihal: </span>
          <strong>{contoh.perihal || '—'}</strong>
        </p>
        <div className="mt-2 whitespace-pre-wrap rounded-xl border border-zinc-200 px-3.5 py-3 text-isi leading-5 text-tinta">
          {contoh.teks ? <TeksBerformat teks={contoh.teks} /> : <span className="text-tinta-redup">—</span>}
        </div>
        <p className="mt-2 text-meta text-tinta-redup">{surat.catatanPratinjau}</p>
      </Kartu>
    </div>
  );
}
