import { requireHrd } from '@/lib/guards';
import { bacaAgendaInterview } from '@/lib/jadwal-agenda-db';
import { CHIP_AGENDA, hitungChip, LABEL_CHIP_AGENDA, saringAgenda, type ChipAgenda } from '@/lib/jadwal-agenda';
import { PageHeader } from '../_ui/StatTile';
import { ChipSaring } from '../_ui/Chip';
import { AgendaTabel } from './AgendaTabel';
import SaringAgenda from './SaringAgenda';

export const dynamic = 'force-dynamic';

/**
 * Jadwal interview (putaran 3, 3 Desember 2026 — keputusan pemilik 10.00, mockup
 * `mockup-fitur-berikutnya/Agenda`). Menu sendiri, semua HRD, BACA SAJA.
 * Alamat baru `/hrd/jadwal-interview`. Isi = interview terjadwal mulai hari ini
 * (WIB) yang kandidatnya masih di tab Interview — `bacaAgendaInterview()`.
 */
export default async function JadwalInterviewPage(props: {
  searchParams: Promise<{ chip?: string; penilai?: string; lowongan?: string }>;
}) {
  const sp = await props.searchParams;
  await requireHrd();
  const sekarang = new Date();
  const agenda = await bacaAgendaInterview(sekarang);
  const chip: ChipAgenda = (CHIP_AGENDA as readonly string[]).includes(sp.chip ?? '') ? (sp.chip as ChipAgenda) : 'semua';
  // Pilihan yang tidak dikenal (jadwalnya sudah lewat / dibatalkan) diabaikan, bukan mengosongkan tabel.
  const penilai = sp.penilai && agenda.opsiPenilai.includes(sp.penilai) ? sp.penilai : null;
  const lowongan = sp.lowongan && agenda.opsiLowongan.some((l) => l.id === sp.lowongan) ? sp.lowongan : null;
  // Jumlah di chip mengikuti saringan Penilai & Lowongan yang sedang dipilih.
  const tersaringLain = saringAgenda(agenda.baris, { chip: 'semua', penilai, lowongan }, sekarang);
  const jumlah = hitungChip(tersaringLain, sekarang);
  const tampil = saringAgenda(agenda.baris, { chip, penilai, lowongan }, sekarang);
  const alamat = (c: ChipAgenda) => {
    const q = new URLSearchParams({ chip: c });
    if (penilai) q.set('penilai', penilai);
    if (lowongan) q.set('lowongan', lowongan);
    return `/hrd/jadwal-interview?${q.toString()}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        judul="Jadwal interview"
        keterangan="Semua interview yang sudah dijadwalkan. Untuk mengatur atau mengubah jadwal, buka kandidatnya di Progress rekrutmen → tab Interview."
      />
      <div className="flex flex-wrap items-center gap-2">
        {CHIP_AGENDA.map((c) => (
          <ChipSaring key={c} aktif={c === chip} href={alamat(c)}>
            {LABEL_CHIP_AGENDA[c]} · {jumlah[c]}
          </ChipSaring>
        ))}
        <span className="flex-1" />
        <SaringAgenda chip={chip} penilai={penilai} lowongan={lowongan} opsiPenilai={agenda.opsiPenilai} opsiLowongan={agenda.opsiLowongan} />
      </div>
      <AgendaTabel baris={tampil} semua={agenda.baris} libur={agenda.libur} sekarang={sekarang} />
    </div>
  );
}
