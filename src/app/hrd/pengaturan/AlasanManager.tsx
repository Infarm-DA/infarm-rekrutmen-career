'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal, { KepalaModal } from '../_ui/Modal';
import { KELAS_CENTANG_JENDELA, KELAS_ISIAN_JENDELA, KELAS_LABEL_JENDELA } from '../_ui/PolaJendela';
import { periksaIsianAlasan, ringkasUbahAlasan, type Alasan, type DaftarAlasan, type JenisAlasan } from '@/lib/alasan-aturan';

/**
 * Pengaturan → Alasan (3 Desember 2026). Bentuknya PERSIS mockup
 * `mockup-fitur-berikutnya/Alasan` (halaman) dan `UbahAlasan` (jendela; "+ Tambah
 * alasan" = jendela yang sama berjudul "Tambah alasan"). Tidak ada Hapus. Nonaktifkan
 * / Aktifkan langsung jalan tanpa pop-up. HRD biasa: lihat saja (route 403).
 */
const KARTU = 'overflow-hidden rounded-xl border border-jendela-garis-kepala bg-white shadow';
const TH = 'border-b border-jendela-garis-kepala px-3.5 py-2.5 text-left text-label font-semibold uppercase tracking-label text-jendela-abu';
const TD = 'border-b border-zinc-100 px-3.5 py-2.5 align-middle text-dasar text-jendela-teks';
const DS = '!text-isi !text-jendela-abu';
const TOMBOL = 'rounded-lg border border-jendela-garis-tutup bg-white px-3 py-1.5 text-isi text-jendela-teks transition hover:bg-jendela-latar disabled:opacity-50';
const TOMBOL_UTAMA = 'ml-auto rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh';

const KARTU_ISI: Record<JenisAlasan, { judul: string; ket: string; sebutan: string }> = {
  TIDAK_LOLOS: {
    judul: 'Alasan Tidak lolos',
    ket: 'Wajib dipilih setiap menekan Tidak lolos. Hanya untuk HRD — tidak ikut ke pesan kandidat.',
    sebutan: 'Alasan Tidak lolos',
  },
  MUNDUR: {
    judul: 'Alasan Mengundurkan diri',
    ket: 'Wajib dipilih saat kandidat mengundurkan diri. Keputusan kandidat, terpisah dari alasan Tidak lolos.',
    sebutan: 'Alasan Mengundurkan diri',
  },
  TOLAK_TAWARAN: {
    judul: 'Alasan menolak tawaran',
    ket: 'Dipilih saat kandidat menolak penawaran kerja. Hanya tulisan labelnya yang bisa diubah.',
    sebutan: 'Alasan menolak tawaran',
  },
};

type Jendela = { jenis: JenisAlasan; alasan: Alasan | null };

export function AlasanManager({
  daftar,
  dipakai,
  bolehUbah,
  terakhir,
}: {
  daftar: DaftarAlasan;
  dipakai: Record<JenisAlasan, Record<string, number>>;
  bolehUbah: boolean;
  terakhir: string | null;
}) {
  const router = useRouter();
  const [jendela, setJendela] = useState<Jendela | null>(null);
  const [sedang, setSedang] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  async function kirim(body: Record<string, unknown>, kunci: string): Promise<boolean> {
    setSedang(kunci);
    setGalat(null);
    const res = await fetch('/api/hrd/alasan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSedang(null);
    if (!res?.ok) {
      setGalat((json as { message?: string }).message ?? 'Gagal menyimpan. Coba lagi.');
      return false;
    }
    router.refresh();
    return true;
  }

  const n = (j: JenisAlasan, kode: string) => `${dipakai[j][kode] ?? 0} lamaran`;
  const status = (a: Alasan) =>
    a.aktif ? (
      <span className="rounded-full bg-jendela-hijau-muda px-2.5 py-[3px] text-meta text-jendela-hijau">Aktif</span>
    ) : (
      <span className="rounded-full bg-zinc-100 px-2.5 py-[3px] text-meta text-zinc-600">Nonaktif</span>
    );
  const tindakan = (j: JenisAlasan, a: Alasan) => (
    <td className={`${TD} whitespace-nowrap text-right`}>
      <button type="button" className={TOMBOL} onClick={() => (setGalat(null), setJendela({ jenis: j, alasan: a }))}>
        Ubah
      </button>
      {j !== 'TOLAK_TAWARAN' && (
        <>
          {' '}
          <button
            type="button"
            className={TOMBOL}
            disabled={sedang !== null}
            onClick={() => void kirim({ action: 'AKTIF', jenis: j, kode: a.kode, aktif: !a.aktif }, `${j}:${a.kode}`)}
          >
            {a.aktif ? 'Nonaktifkan' : 'Aktifkan'}
          </button>
        </>
      )}
    </td>
  );
  const kepala = (j: JenisAlasan) => (
    <div className="flex items-center gap-3 border-b border-jendela-garis-bagian px-5 py-4">
      <div>
        <h2 className="m-0 font-sans text-[15px] font-semibold text-jendela-teks">{KARTU_ISI[j].judul}</h2>
        <p className="m-0 mt-1 text-isi text-jendela-abu">{KARTU_ISI[j].ket}</p>
      </div>
      {bolehUbah && j !== 'TOLAK_TAWARAN' && (
        <button type="button" className={TOMBOL_UTAMA} onClick={() => (setGalat(null), setJendela({ jenis: j, alasan: null }))}>
          + Tambah alasan
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {galat && !jendela && <p className="m-0 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-isi text-jendela-merah">{galat}</p>}
      <section className={KARTU}>
        {kepala('TIDAK_LOLOS')}
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={TH}>Alasan</th>
              <th className={TH}>Label pendek (chip)</th>
              <th className={TH}>Catatan wajib</th>
              <th className={`${TH} !text-right`}>Dipakai</th>
              <th className={TH}>Status</th>
              {bolehUbah && <th className={`${TH} !text-right`}>Tindakan</th>}
            </tr>
          </thead>
          <tbody>
            {daftar.TIDAK_LOLOS.map((a) => (
              <tr key={a.kode}>
                <td className={TD}>{a.label}</td>
                <td className={`${TD} ${DS}`}>{a.labelPendek ?? '—'}</td>
                <td className={`${TD} ${DS}`}>{a.catatanWajib ? 'Ya' : 'Tidak'}</td>
                <td className={`${TD} ${DS} text-right`}>{n('TIDAK_LOLOS', a.kode)}</td>
                <td className={TD}>{status(a)}</td>
                {bolehUbah && tindakan('TIDAK_LOLOS', a)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className={KARTU}>
        {kepala('MUNDUR')}
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={TH}>Alasan</th>
              <th className={TH}>Catatan wajib</th>
              <th className={`${TH} !text-right`}>Dipakai</th>
              <th className={TH}>Status</th>
              {bolehUbah && <th className={`${TH} !text-right`}>Tindakan</th>}
            </tr>
          </thead>
          <tbody>
            {daftar.MUNDUR.map((a) => (
              <tr key={a.kode}>
                <td className={TD}>{a.label}</td>
                <td className={`${TD} ${DS}`}>{a.catatanWajib ? 'Ya' : 'Tidak'}</td>
                <td className={`${TD} ${DS} text-right`}>{n('MUNDUR', a.kode)}</td>
                <td className={TD}>{status(a)}</td>
                {bolehUbah && tindakan('MUNDUR', a)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className={KARTU}>
        {kepala('TOLAK_TAWARAN')}
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={TH}>Alasan</th>
              <th className={`${TH} !text-right`}>Dipakai</th>
              {bolehUbah && <th className={`${TH} !text-right`}>Tindakan</th>}
            </tr>
          </thead>
          <tbody>
            {daftar.TOLAK_TAWARAN.map((a) => (
              <tr key={a.kode}>
                <td className={TD}>{a.label}</td>
                <td className={`${TD} ${DS} text-right`}>{n('TOLAK_TAWARAN', a.kode)}</td>
                {bolehUbah && tindakan('TOLAK_TAWARAN', a)}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-between gap-4 bg-zinc-50 px-5 py-3 text-meta text-jendela-abu">
          <span>Alasan yang dinonaktifkan tidak muncul lagi di pilihan; lamaran lama tetap menampilkan alasannya.</span>
          {terakhir && <span className="whitespace-nowrap">Terakhir diubah {terakhir}</span>}
        </div>
      </section>

      {jendela && (
        <JendelaAlasan
          jendela={jendela}
          daftar={daftar}
          dipakai={jendela.alasan ? (dipakai[jendela.jenis][jendela.alasan.kode] ?? 0) : 0}
          sedang={sedang !== null}
          galat={galat}
          tutup={() => sedang === null && setJendela(null)}
          simpan={async (isian) => {
            const ok = await kirim(
              jendela.alasan
                ? { action: 'UBAH', jenis: jendela.jenis, kode: jendela.alasan.kode, isian }
                : { action: 'TAMBAH', jenis: jendela.jenis, isian },
              'jendela',
            );
            if (ok) setJendela(null);
          }}
        />
      )}
    </div>
  );
}

/** Jendela Ubah / Tambah alasan — mockup `UbahAlasan`. */
function JendelaAlasan({
  jendela,
  daftar,
  dipakai,
  sedang,
  galat,
  tutup,
  simpan,
}: {
  jendela: Jendela;
  daftar: DaftarAlasan;
  dipakai: number;
  sedang: boolean;
  galat: string | null;
  tutup: () => void;
  simpan: (isian: { label: string; labelPendek: string; catatanWajib: boolean }) => void;
}) {
  const { jenis, alasan } = jendela;
  const [x, setX] = useState({ label: alasan?.label ?? '', labelPendek: alasan?.labelPendek ?? '', catatanWajib: alasan?.catatanWajib ?? false });
  const cek = periksaIsianAlasan(jenis, x, daftar[jenis], alasan?.kode ?? null);
  const salah = cek.ok ? {} : cek.galat;
  const ubahLabel = alasan !== null && x.label.trim() !== alasan.label;
  const ubahPendek = alasan !== null && x.labelPendek.trim() !== (alasan.labelPendek ?? '');
  const ringkas = alasan && cek.ok ? ringkasUbahAlasan(alasan.label, cek.nilai.label, dipakai) : null;
  const judul = alasan ? 'Ubah alasan' : 'Tambah alasan';
  const kotak = (berubah: boolean, adaGalat: boolean) =>
    `${KELAS_ISIAN_JENDELA} w-full ${adaGalat ? '!border-rose-600' : berubah ? '!border-2 !border-amber-600' : ''}`;

  return (
    <Modal tutup={tutup} lebar="libur" label={judul}>
      <KepalaModal judul={judul} keterangan={KARTU_ISI[jenis].sebutan} tutup={tutup} />
      <div className="flex flex-col gap-4 px-7 py-5">
        <div>
          <label className={KELAS_LABEL_JENDELA} htmlFor="alasan-label">
            Alasan
          </label>
          <input id="alasan-label" value={x.label} onChange={(e) => setX({ ...x, label: e.target.value })} className={kotak(ubahLabel, Boolean(salah.label))} />
          {salah.label && x.label !== '' && <p className="m-0 mt-1 text-meta text-jendela-merah">{salah.label}</p>}
        </div>
        {jenis === 'TIDAK_LOLOS' && (
          <div>
            <label className={KELAS_LABEL_JENDELA} htmlFor="alasan-pendek">
              Label pendek (chip di tab Tidak lolos)
            </label>
            <input
              id="alasan-pendek"
              value={x.labelPendek}
              onChange={(e) => setX({ ...x, labelPendek: e.target.value })}
              className={kotak(ubahPendek, Boolean(salah.labelPendek) && x.labelPendek !== '')}
            />
            {salah.labelPendek && x.labelPendek !== '' && <p className="m-0 mt-1 text-meta text-jendela-merah">{salah.labelPendek}</p>}
          </div>
        )}
        {jenis !== 'TOLAK_TAWARAN' && (
          <label className="flex items-start gap-2.5 text-dasar">
            <input type="checkbox" checked={x.catatanWajib} onChange={(e) => setX({ ...x, catatanWajib: e.target.checked })} className={`${KELAS_CENTANG_JENDELA} mt-px`} />
            <span>
              Catatan wajib diisi
              <br />
              <span className="text-meta text-jendela-abu">HRD harus menulis catatan tambahan saat memilih alasan ini.</span>
            </span>
          </label>
        )}
        {galat && <p className="m-0 text-meta text-jendela-merah">{galat}</p>}
      </div>
      <div
        className={`flex items-center gap-3 px-7 py-3.5 ${
          ringkas ? 'border-t border-amber-200 bg-amber-50' : 'border-t border-jendela-garis-kepala bg-zinc-50'
        }`}
      >
        <span className={`flex-1 text-meta ${ringkas ? 'text-amber-800' : 'text-jendela-abu'}`}>{ringkas}</span>
        <button
          type="button"
          onClick={tutup}
          disabled={sedang}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-[9px] text-isi text-jendela-teks transition hover:bg-zinc-50"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={() => simpan(x)}
          disabled={sedang || !cek.ok}
          className="rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-45"
        >
          {sedang ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </Modal>
  );
}
