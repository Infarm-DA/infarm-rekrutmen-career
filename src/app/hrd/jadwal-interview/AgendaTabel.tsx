import Link from 'next/link';
import type { BarisLibur } from '@/lib/hari-libur';
import {
  jamWib,
  kelompokHari,
  kepalaHari,
  keteranganAgenda,
  peringatanAgenda,
  sebutanJenis,
  sudahMulai,
  teksPenilaian,
  type BarisAgenda,
} from '@/lib/jadwal-agenda';
import { KELAS_LENCANA } from '@/lib/lencana';
import { KELAS_KARTU } from '../_ui/Kartu';
import { kelasTombol } from '../_ui/Tombol';

/**
 * Tabel Jadwal interview (putaran 3, mockup Agenda) — BACA SAJA. Satu kelompok
 * per hari; baris berperingatan berlatar kuning + kapsul. Tidak ada satu pun
 * tombol yang mengubah jadwal: "Buka kandidat" & "Tinjau hasil" membawa ke baris
 * kandidat di Progress rekrutmen (pola `?ke=` yang sudah ada).
 */

const TH = 'border-b border-zinc-200 px-3.5 py-2.5 text-left text-label font-semibold uppercase tracking-label text-tinta-redup';
const TD = 'border-b border-zinc-100 px-3.5 py-3 align-top text-dasar text-tinta';
const DS = 'mt-0.5 block text-meta text-tinta-redup';
const PIL = 'inline-block whitespace-nowrap rounded-full px-2.5 py-[3px] text-meta';

/** Alamat baris kandidat di Progress rekrutmen — `ke` mencari tab & halamannya. */
export const alamatKandidat = (lamaranId: string, buka?: 'hasil') =>
  `/hrd/lamaran?ke=${encodeURIComponent(lamaranId)}${buka ? `&buka=${buka}` : ''}`;

/** Isi kolom Keadaan — dipakai juga bagian "Interview hari ini" di Kandidat. */
export function KeadaanAgenda({
  baris,
  semua,
  libur,
  sekarang,
}: {
  baris: BarisAgenda;
  semua: readonly BarisAgenda[];
  libur: readonly BarisLibur[];
  sekarang: Date;
}) {
  const peringatan = peringatanAgenda(baris, semua, libur);
  const penilaian = teksPenilaian(baris, sekarang);
  const ket = keteranganAgenda(baris, sekarang);
  return (
    <span className="flex flex-col items-start gap-1">
      {penilaian && <span className={`${PIL} ${penilaian.lengkap ? KELAS_LENCANA.hijau : KELAS_LENCANA.netral}`}>{penilaian.teks}</span>}
      {peringatan.map((p) => (
        <span key={p} className={`${PIL} ${KELAS_LENCANA.amber}`}>
          {p}
        </span>
      ))}
      {ket && <span className={`${DS} !mt-0`}>{ket}</span>}
    </span>
  );
}

export function TempatAgenda({ baris }: { baris: BarisAgenda }) {
  const jenis = sebutanJenis(baris.jenis);
  if (!jenis) return <>{baris.lokasi ?? '—'}</>;
  return (
    <>
      {jenis}
      {baris.lokasi && <span className={`${DS} break-words`}>{baris.lokasi}</span>}
    </>
  );
}

export function AgendaTabel({
  baris,
  semua,
  libur,
  sekarang,
}: {
  baris: readonly BarisAgenda[];
  /** Seluruh jadwal mendatang — dasar bentrok, walau barisnya tersaring. */
  semua: readonly BarisAgenda[];
  libur: readonly BarisLibur[];
  sekarang: Date;
}) {
  const kelompok = kelompokHari(baris);
  return (
    <section className={`${KELAS_KARTU} overflow-hidden`}>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${TH} w-[90px]`}>Jam</th>
            <th className={TH}>Kandidat</th>
            <th className={TH}>Tempat</th>
            <th className={TH}>Penilai</th>
            <th className={TH}>Keadaan</th>
            <th className={`${TH} !text-right`}>Tindakan</th>
          </tr>
        </thead>
        <tbody>
          {kelompok.length === 0 && (
            <tr>
              <td colSpan={6} className={`${TD} text-tinta-redup`}>
                Tidak ada interview terjadwal untuk saringan ini.
              </td>
            </tr>
          )}
          {kelompok.map((k) => {
            const kepala = kepalaHari(k.tanggal, sekarang, libur);
            return (
              <KelompokHari key={k.tanggal} kepala={kepala}>
                {k.baris.map((b) => {
                  const kuning = peringatanAgenda(b, semua, libur).length > 0;
                  const lewat = sudahMulai(b, sekarang);
                  return (
                    <tr key={b.sessionId} className={kuning ? 'bg-amber-50' : ''} data-baris-agenda={b.lamaranId}>
                      <td className={TD}>
                        {jamWib(b.mulai)}
                        <span className={DS}>{b.menit} menit</span>
                      </td>
                      <td className={TD}>
                        {b.nama}
                        {b.lowongan && <span className={DS}>{b.lowongan}</span>}
                      </td>
                      <td className={`${TD} max-w-[260px]`}>
                        <TempatAgenda baris={b} />
                      </td>
                      <td className={TD}>
                        {b.penilai.length > 0 ? b.penilai.map((p) => p.nama).join(', ') : <span className="text-zinc-400">Belum ada penilai</span>}
                      </td>
                      <td className={TD}>
                        <KeadaanAgenda baris={b} semua={semua} libur={libur} sekarang={sekarang} />
                      </td>
                      <td className={`${TD} text-right`}>
                        {lewat ? (
                          <Link href={alamatKandidat(b.lamaranId, 'hasil')} className={kelasTombol('sekunder')}>
                            Tinjau hasil
                          </Link>
                        ) : (
                          <Link href={alamatKandidat(b.lamaranId)} className={kelasTombol('sekunder')}>
                            Buka kandidat
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </KelompokHari>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function KelompokHari({
  kepala,
  children,
}: {
  kepala: { teks: string; libur: string | null; namaLibur: string | null };
  children: React.ReactNode;
}) {
  return (
    <>
      <tr>
        <td colSpan={6} className="border-b border-zinc-200 bg-brand-50 px-3.5 py-2.5 text-isi font-semibold text-tinta">
          {kepala.teks}
          {kepala.libur && (
            <>
              {' · '}
              <span className="text-amber-800" title={kepala.namaLibur ?? undefined}>
                {kepala.libur}
              </span>
            </>
          )}
        </td>
      </tr>
      {children}
    </>
  );
}
