import { requireHrd } from '@/lib/guards';
import { daftarTemplateWa, type TemplateWaTampil } from '@/lib/template-wa-store';
import { PageHeader } from '../_ui/StatTile';
import { Kartu } from '../_ui/Kartu';
import SubTabHalaman from '../_ui/SubTabHalaman';
import { IconSurat } from '../_ui/Icons';
import TemplateWaManager from '../screening/TemplateWaManager';

export const dynamic = 'force-dynamic';

type Tab = 'prescreening' | 'psikotes' | 'interview' | 'tidak-lolos';

const KETERANGAN_SEMENTARA: Record<Exclude<Tab, 'interview'>, string> = {
  prescreening:
    'Untuk sekarang template prescreening WhatsApp per lowongan ditulis dari jendela "Kirim prescreening" di Progress rekrutmen, lewat pilihan "Perbarui template default lowongan ini". Tautan SoW tidak perlu ditulis di template — tulis {{sow}}, dan isinya diambil dari Rincian lowongan.',
  psikotes:
    'Untuk sekarang template undangan psikotes ditulis dari jendela "Kirim link tes" di Progress rekrutmen, lewat pilihan "Perbarui template default lowongan ini".',
  'tidak-lolos':
    'Untuk sekarang template penolakan ditulis dari jendela "Tidak lolos" di Progress rekrutmen. Satu bunyi untuk semua tahap.',
};

/**
 * Template pesan (20 Oktober 2026, keputusan bagian 9a).
 *
 * TAHAP H1: KERANGKA SAJA. Satu-satunya tab yang sudah berisi adalah
 * **Undangan interview** — `TemplateWaManager` yang dulu tab "Template
 * WhatsApp" di Dokumen & Form, dipindah ke sini (bukan disalin: tab lamanya
 * dibuang, supaya tidak ada dua tempat yang menyunting pustaka yang sama).
 * Tiga tab lain menunggu H3; keterangannya menyebut di mana template itu
 * disunting selama halaman ini belum jadi.
 */
export default async function TemplatePesanPage({ searchParams }: { searchParams: { tab?: string } }) {
  await requireHrd();
  const pilihan: Tab[] = ['prescreening', 'psikotes', 'interview', 'tidak-lolos'];
  const tab: Tab = pilihan.includes(searchParams.tab as Tab) ? (searchParams.tab as Tab) : 'prescreening';

  // Sama dengan yang dulu dikerjakan halaman Dokumen & Form: kalau tabelnya
  // belum ada (migrasi belum jalan), layar menyebutkannya alih-alih gagal.
  let templateWa: TemplateWaTampil[] = [];
  let templateWaTersedia = true;
  if (tab === 'interview') {
    try {
      templateWa = await daftarTemplateWa('UNDANGAN_INTERVIEW');
    } catch {
      templateWaTersedia = false;
    }
  }

  const butir = [
    { kunci: 'prescreening' as const, teks: 'Prescreening (WA)' },
    { kunci: 'psikotes' as const, teks: 'Undangan psikotes' },
    { kunci: 'interview' as const, teks: 'Undangan interview' },
    { kunci: 'tidak-lolos' as const, teks: 'Tidak lolos' },
  ].map((b) => ({ ...b, href: `/hrd/template-pesan?tab=${b.kunci}`, ikon: <IconSurat className="h-4 w-4" /> }));

  return (
    <div>
      <PageHeader
        judul="Template pesan"
        lencana="penyiapan"
        keterangan="Bunyi pesan yang dikirim ke kandidat: prescreening, undangan psikotes, undangan interview, dan kabar tidak lolos."
      />
      <div className="mt-4">
        <SubTabHalaman<Tab> label="Sub-tab template pesan" aktif={tab} butir={butir} />
      </div>
      <div className="mt-6">
        {tab === 'interview' ? (
          <TemplateWaManager templates={templateWa} tersedia={templateWaTersedia} />
        ) : (
          <Kartu className="p-6 text-isi text-tinta">
            <p className="font-semibold">Halaman pengelolaan template ini belum dibangun.</p>
            <p className="mt-1 max-w-baca text-meta text-tinta-redup">{KETERANGAN_SEMENTARA[tab]}</p>
          </Kartu>
        )}
      </div>
    </div>
  );
}
