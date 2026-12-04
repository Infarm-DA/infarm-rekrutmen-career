import Link from 'next/link';
import { bacaAgendaInterview } from '@/lib/jadwal-agenda-db';
import { jamWib, masukChip, peringatanAgenda, sebutanJenis, tanggalWib, tulisHari, type BarisAgenda } from '@/lib/jadwal-agenda';
import { KeadaanAgenda } from '../jadwal-interview/AgendaTabel';

/**
 * Bagian "Interview hari ini" di halaman Kandidat (putaran 3, mockup
 * `KandidatInterview`) — di antara kartu angka dan Alur rekrutmen. Data dari
 * pembaca yang SAMA dengan halaman Jadwal interview (`bacaAgendaInterview`),
 * jadi kolom & peringatannya pasti sama. Tidak ikut saringan posisi/departemen
 * halaman Kandidat: jadwal hari ini dibaca utuh, seperti di halaman Jadwal.
 * Gagal membaca = bagian ini tidak digambar (fitur tambahan tidak boleh
 * mematikan halaman Kandidat).
 */

const IKON = (
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </>
);

function tempat(b: BarisAgenda): string {
  const jenis = sebutanJenis(b.jenis);
  if (!jenis) return b.lokasi ?? '—';
  return b.jenis === 'OFFLINE' && b.lokasi ? `${jenis} · ${b.lokasi}` : jenis;
}

export async function InterviewHariIni() {
  const sekarang = new Date();
  const agenda = await bacaAgendaInterview(sekarang).catch((e) => {
    console.error('[kandidat] jadwal interview gagal dibaca:', e);
    return null;
  });
  if (!agenda) return null;
  const hariIni = agenda.baris.filter((b) => masukChip('hari-ini', b, sekarang)).sort((a, b) => a.mulai.localeCompare(b.mulai));
  const besok = agenda.baris.filter((b) => masukChip('besok', b, sekarang)).length;
  const tautan = (
    <Link href="/hrd/jadwal-interview?chip=hari-ini" className="ml-auto text-isi font-semibold text-brand-700 no-underline hover:text-brand-750">
      Lihat semua jadwal →
    </Link>
  );

  if (hariIni.length === 0) {
    return (
      <section className="mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 bg-white px-5 py-3">
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-tinta-redup">
          {IKON}
        </svg>
        <span className="text-dasar text-tinta">Tidak ada interview hari ini.</span>
        <span className="text-isi text-tinta-redup">{besok > 0 ? `Besok ${besok} interview.` : 'Besok tidak ada interview.'}</span>
        {tautan}
      </section>
    );
  }

  return (
    <section className="mt-6 overflow-hidden rounded-xl border-2 border-brand-600 bg-white">
      <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
        <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-brand-600">
          {IKON}
        </svg>
        <h2 className="m-0 font-sans text-[16px] font-semibold text-tinta">Interview hari ini · {hariIni.length}</h2>
        <span className="text-isi text-tinta-redup">
          {tulisHari(tanggalWib(sekarang))} · {besok > 0 ? `besok ${besok} interview` : 'besok tidak ada interview'}
        </span>
        {tautan}
      </div>
      {hariIni.map((b) => {
        const kuning = peringatanAgenda(b, agenda.baris, agenda.libur).length > 0;
        return (
          <div
            key={b.sessionId}
            data-baris-hari-ini={b.lamaranId}
            className={`grid items-center gap-3 border-t border-zinc-100 px-5 py-2.5 text-dasar md:grid-cols-[90px_minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,1.3fr)] ${kuning ? 'bg-amber-50' : ''}`}
          >
            <span>{jamWib(b.mulai)}</span>
            <span>
              {b.nama}
              {b.lowongan && <span className="block text-meta text-tinta-redup">{b.lowongan}</span>}
            </span>
            <span className="break-words text-meta text-tinta-redup">{tempat(b)}</span>
            <span className="text-meta text-tinta-redup">
              {b.penilai.length > 0 ? b.penilai.map((p) => p.nama).join(', ') : 'Belum ada penilai'}
            </span>
            <KeadaanAgenda baris={b} semua={agenda.baris} libur={agenda.libur} sekarang={sekarang} />
          </div>
        );
      })}
    </section>
  );
}
