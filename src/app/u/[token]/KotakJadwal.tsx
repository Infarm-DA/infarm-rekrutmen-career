/**
 * Kotak "Jadwal interview Anda" di kepala Lembar Kandidat (/u), hanya untuk
 * PENILAI (9j butir 8; mockup 9j papan 5 & 6). Menggantikan satu baris teks
 * "Interview <tanggal> · <lokasi>".
 *
 * Online/Offline tampil HANYA kalau tercatat (`interview_jenis`, sejak 9j):
 * jadwal lama tanpa isian itu tampil tanpa keterangan, tidak ditebak dari isi
 * lokasinya (jawaban benturan 4). Lokasi berbentuk alamat web jadi tautan.
 *
 * Ukuran dari mockup: kotak 12px padding & sudut, label 11px/600, waktu
 * 14px/700, pil jenis 12px/600 putih bergaris.
 */
const hari = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d);
const pukul = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
    .format(d)
    .replace(':', '.');

const SEBUTAN_JENIS: Record<string, string> = { ONLINE: 'Online', OFFLINE: 'Tatap muka' };

export default function KotakJadwal({
  mulai,
  menit,
  jenis,
  lokasi,
}: {
  mulai: Date;
  menit: number | null;
  jenis: string | null;
  lokasi: string | null;
}) {
  const sebutan = jenis ? SEBUTAN_JENIS[jenis] ?? null : null;
  const tautan = lokasi && /^https?:\/\//i.test(lokasi.trim()) ? lokasi.trim() : null;
  return (
    <div className="mt-1 w-full max-w-[520px] rounded-xl border border-brand-200 bg-brand-25 p-3 text-left">
      <p className="text-label font-semibold uppercase tracking-label text-soil">Jadwal interview Anda</p>
      <p className="mt-1 text-dasar text-tinta">
        <span className="font-bold">
          {hari(mulai)} · {pukul(mulai)} WIB
        </span>
        {menit ? ` (${menit} menit)` : ''}
      </p>
      {(sebutan || lokasi) && (
        // Teks biasa, bukan flex: lokasi yang panjang membungkus DI SEBELAH pil
        // (mockup), bukan turun ke baris sendiri.
        <p className="mt-1.5 text-dasar leading-[26px] text-tinta">
          {sebutan && (
            <span className="mr-1.5 inline-block rounded-full border border-zinc-300 bg-white px-2.5 py-1 align-middle text-meta font-semibold leading-4 text-zinc-700">
              {sebutan}
            </span>
          )}
          {tautan ? (
            <a href={tautan} target="_blank" rel="noopener noreferrer" className="break-all text-brand-600 underline">
              {tautan.replace(/^https?:\/\//i, '')}
            </a>
          ) : (
            lokasi && <span>{lokasi}</span>
          )}
        </p>
      )}
    </div>
  );
}
