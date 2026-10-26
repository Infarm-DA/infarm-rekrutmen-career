import Link from 'next/link';
import { ModePrescreening, Prisma } from '@prisma/client';
import { requireHrd } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { daftarTemplateWa, type TemplateWaTampil } from '@/lib/template-wa-store';
import { daftarTemplatePesan, namaTesDb, type TemplatePesanTersimpan } from '@/lib/kiriman';
import { bahanPesanWa } from '@/lib/prescreening-wa';
import { sebutanLowongan, statusLowongan } from '@/lib/lowongan';
import { opsiLowongan, pisahLowongan } from '@/lib/lowongan-pilihan';
import {
  NAMA_CONTOH_PRATINJAU,
  naskahBawaan,
  type DataKiriman,
  type SaluranKiriman,
} from '@/lib/template-kiriman';
import { PageHeader } from '../_ui/StatTile';
import { Kartu } from '../_ui/Kartu';
import { Lencana } from '../_ui/Lencana';
import TemplateWaManager from '../screening/TemplateWaManager';
import PenyuntingTemplate, { type TersimpanTampil } from './PenyuntingTemplate';
import { naskahEmailInterview } from '@/lib/naskah-interview';
import { dataUndanganInterview } from '@/lib/template-wa';

export const dynamic = 'force-dynamic';

type Tab = 'prescreening' | 'psikotes' | 'interview' | 'tidak-lolos';

/**
 * Navigasi tegak "Jenis pesan" (mockup TP-Prescreening / TP-Psikotes). Tinggal
 * di ALAMAT (`?tab=`), seperti sub-tab halaman penunjang lain.
 */
const JENIS_PESAN: { kunci: Tab; judul: string; keterangan: string }[] = [
  { kunci: 'prescreening', judul: 'Prescreening', keterangan: 'WhatsApp · khusus per lowongan' },
  { kunci: 'psikotes', judul: 'Undangan psikotes', keterangan: 'Email · WhatsApp · satu umum' },
  { kunci: 'interview', judul: 'Undangan interview', keterangan: 'Email · WhatsApp (beberapa variasi, satu default)' },
  { kunci: 'tidak-lolos', judul: 'Tidak lolos', keterangan: 'Email · WhatsApp · satu umum untuk semua tahap' },
];

const LOWONGAN_PRESCREENING = {
  id: true,
  name: true,
  jabatan: true,
  posisi: true,
  isActive: true,
  openAt: true,
  closeAt: true,
  sowUrl: true,
} satisfies Prisma.PositionSelect;

/** Tanggal tenggat contoh untuk pratinjau: 7 hari dari sekarang, WIB. */
function tenggatContoh(): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(
    new Date(Date.now() + 7 * 24 * 3600 * 1000),
  );
}

function tampil(t: TemplatePesanTersimpan): TersimpanTampil {
  return { perihal: t.perihal, isi: t.isi, diubahPada: t.diubahPada, diubahOleh: t.diubahOleh };
}

/**
 * Template pesan (Tahap H3, 24 Oktober 2026 — keputusan bagian 9a).
 *
 * Susunannya mengikuti mockup: jenis pesan di kiri → daftar template jenis itu
 * → penyunting → pratinjau terisi. SATU tabel untuk tiga jenis
 * (`template_kiriman`); undangan interview tetap di `wa_templates`.
 *
 * | Jenis | Cakupan |
 * |---|---|
 * | Prescreening (WA) | khusus per lowongan, TANPA template umum |
 * | Undangan psikotes | satu template umum per saluran |
 * | Undangan interview | beberapa variasi WA, satu boleh jadi default |
 * | Tidak lolos | satu template umum per saluran, semua tahap |
 *
 * Mockup TP-Prescreening menampilkan baris "Umum (cadangan)" — itu TIDAK
 * diikuti: lowongan tanpa template DAN tanpa soal prescreening dipasang = tanpa
 * prescreening (Revisi A, diubah H7b 21 Oktober 2026).
 */
export default async function TemplatePesanPage({
  searchParams,
}: {
  searchParams: { tab?: string; lowongan?: string; ditutup?: string; kanal?: string };
}) {
  await requireHrd();
  const tab: Tab = JENIS_PESAN.some((j) => j.kunci === searchParams.tab) ? (searchParams.tab as Tab) : 'prescreening';

  return (
    <div>
      <PageHeader
        judul="Template pesan"
        lencana="penyiapan"
        keterangan="Bunyi bawaan setiap pesan yang dikirim ke kandidat. Saat mengirim, HRD masih bisa menyunting untuk pengiriman itu saja."
      />
      <div className="mt-5 grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Jenis pesan" className="flex flex-col gap-1">
          <span className="px-3 pb-1 text-label font-semibold uppercase tracking-label text-soil">Jenis pesan</span>
          {JENIS_PESAN.map((j) => (
            <Link
              key={j.kunci}
              href={`/hrd/template-pesan?tab=${j.kunci}`}
              aria-current={j.kunci === tab ? 'page' : undefined}
              className={`flex flex-col gap-0.5 rounded-[10px] border px-3 py-2.5 text-tinta no-underline hover:bg-zinc-50 hover:text-tinta ${
                j.kunci === tab ? 'border-brand-600 bg-white' : 'border-transparent'
              }`}
            >
              <strong className="text-isi">{j.judul}</strong>
              <span className="text-meta text-tinta-redup">{j.keterangan}</span>
            </Link>
          ))}
        </nav>
        <div className="min-w-0">
          {tab === 'prescreening' && <TabPrescreening pilih={searchParams.lowongan} tampilDitutup={searchParams.ditutup === '1'} />}
          {tab === 'psikotes' && <TabUmum jenis="PSIKOTES" />}
          {tab === 'tidak-lolos' && <TabUmum jenis="PENOLAKAN" />}
          {tab === 'interview' && <TabInterview kanal={searchParams.kanal === 'email' ? 'email' : 'wa'} />}
        </div>
      </div>
    </div>
  );
}

/** Prescreening (WA): satu baris per lowongan bermode WhatsApp. */
async function TabPrescreening({ pilih, tampilDitutup }: { pilih?: string; tampilDitutup: boolean }) {
  const [semuaLowongan, templates, namaTes] = await Promise.all([
    prisma.position.findMany({
      where: { modePrescreening: ModePrescreening.WHATSAPP },
      select: LOWONGAN_PRESCREENING,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    }),
    daftarTemplatePesan('PRESCREENING_WA'),
    namaTesDb(),
  ]);
  const milik = new Map(templates.map((t) => [t.positionId, t]));
  // Lowongan DITUTUP disembunyikan secara bawaan (M1) — aturan bersama
  // `lowongan-pilihan.ts`. Yang sedang dibuka lewat `?lowongan=` tetap tampil.
  const sekarang = new Date();
  const berstatus = semuaLowongan.map((l) => ({
    ...l,
    status: statusLowongan({ aktif: l.isActive, openAt: l.openAt, closeAt: l.closeAt }, sekarang),
  }));
  const { ditutup } = pisahLowongan(berstatus);
  const lowongan = tampilDitutup ? berstatus : opsiLowongan(berstatus, [pilih]);
  const tersembunyi = ditutup.filter((l) => !lowongan.includes(l)).length;
  const terpilih = lowongan.find((l) => l.id === pilih) ?? lowongan[0] ?? null;
  const bahan = terpilih ? await bahanPesanWa(terpilih.id) : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
      <Kartu className="h-fit p-3">
        <p className="px-1 pb-2 text-label font-semibold uppercase tracking-label text-soil">Template prescreening</p>
        {lowongan.length === 0 ? (
          <p className="px-1 text-meta text-tinta-redup">
            Belum ada lowongan dengan prescreening lewat WhatsApp. Mode prescreening dipilih di Pengaturan lowongan →
            Rincian lowongan.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {lowongan.map((l) => {
              const ada = milik.has(l.id);
              return (
                <li key={l.id}>
                  <Link
                    href={`/hrd/template-pesan?tab=prescreening&lowongan=${l.id}`}
                    aria-current={terpilih?.id === l.id ? 'true' : undefined}
                    className={`flex items-start justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-isi text-tinta no-underline hover:text-tinta ${
                      terpilih?.id === l.id ? 'border-brand-600 bg-brand-50' : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <span className="min-w-0">
                      <strong className="block">{sebutanLowongan(l)}</strong>
                      <span className={`text-meta ${ada ? 'text-tinta-redup' : 'text-amber-800'}`}>
                        {ada ? 'khusus lowongan ini' : 'belum ada template — belum bisa dikirimi prescreening'}
                      </span>
                    </span>
                    {!l.isActive && <Lencana nada="netral">ditutup</Lencana>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {(tampilDitutup ? ditutup.length > 0 : tersembunyi > 0) && (
          <Link
            href={`/hrd/template-pesan?tab=prescreening${pilih ? `&lowongan=${encodeURIComponent(pilih)}` : ''}${tampilDitutup ? '' : '&ditutup=1'}`}
            className="mt-2 block rounded-lg px-1 py-1 text-meta text-zinc-600 no-underline hover:bg-zinc-50"
          >
            {tampilDitutup ? (
              <span className="font-medium text-brand-700">Sembunyikan lowongan ditutup</span>
            ) : (
              <>
                {tersembunyi} lowongan ditutup tidak ditampilkan ·{' '}
                <span className="font-medium text-brand-700">Tampilkan</span>
              </>
            )}
          </Link>
        )}
        <p className="mt-2 px-1 text-meta text-tinta-redup">
          Tidak ada template umum. Lowongan yang memasang soal prescreening tapi belum punya template:
          pelamarnya tertahan di Lolos CV. Tanpa soal dan tanpa template: tanpa prescreening. Lowongan lewat
          aplikasi tidak tampil di sini.
        </p>
      </Kartu>
      {terpilih && bahan ? (
        <PenyuntingTemplate
          key={terpilih.id}
          jenis="PRESCREENING_WA"
          positionId={terpilih.id}
          sasaran={sebutanLowongan(terpilih)}
          saluranTersedia={['WHATSAPP']}
          tersimpan={milik.get(terpilih.id) ? { WHATSAPP: tampil(milik.get(terpilih.id)!) } : {}}
          bawaan={{ WHATSAPP: naskahBawaan({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP' }) }}
          contoh={{
            nama: NAMA_CONTOH_PRATINJAU,
            posisi: sebutanLowongan(terpilih),
            pertanyaan: bahan.pertanyaan,
            sow: bahan.sow,
          }}
          tautanSow={bahan.sow}
          namaTes={namaTes}
          jumlahSoal={bahan.jumlahSoal}
        />
      ) : null}
    </div>
  );
}

/** Undangan psikotes & tidak lolos: satu template umum per saluran. */
async function TabUmum({ jenis }: { jenis: 'PSIKOTES' | 'PENOLAKAN' }) {
  const [templates, namaTes, contohLowongan] = await Promise.all([
    daftarTemplatePesan(jenis),
    namaTesDb(),
    prisma.position.findFirst({
      where: { isActive: true },
      select: { name: true, jabatan: true, posisi: true },
      orderBy: { name: 'asc' },
    }),
  ]);
  const tersimpan: Partial<Record<SaluranKiriman, TersimpanTampil>> = {};
  for (const t of templates) tersimpan[t.saluran] = tampil(t);
  const contoh: DataKiriman = {
    nama: NAMA_CONTOH_PRATINJAU,
    // Posisi contoh dari lowongan sungguhan yang sedang dibuka — bukan nama
    // karangan. Tanpa lowongan, penandanya tampil kosong di pratinjau.
    posisi: contohLowongan ? sebutanLowongan(contohLowongan) : null,
    tenggat: tenggatContoh(),
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
      <Kartu className="h-fit p-3">
        <p className="px-1 pb-2 text-label font-semibold uppercase tracking-label text-soil">
          {jenis === 'PSIKOTES' ? 'Template undangan psikotes' : 'Template tidak lolos'}
        </p>
        <div className="flex items-start justify-between gap-2 rounded-[10px] border border-brand-600 bg-brand-50 px-3 py-2.5 text-isi">
          <span>
            <strong className="block">Umum</strong>
            <span className="text-meta text-tinta-redup">
              {jenis === 'PSIKOTES' ? 'dipakai semua lowongan' : 'dipakai semua lowongan & semua tahap'}
            </span>
          </span>
          <Lencana nada="hijau">default</Lencana>
        </div>
        <p className="mt-2 px-1 text-meta text-tinta-redup">
          {jenis === 'PSIKOTES'
            ? 'Nama posisi dan paket tes sudah berbeda per kandidat lewat penanda, jadi tidak perlu template per lowongan.'
            : 'Satu bunyi untuk tahap mana pun. Template per tahap belum tersedia.'}
        </p>
      </Kartu>
      <PenyuntingTemplate
        jenis={jenis}
        positionId={null}
        sasaran="Umum"
        saluranTersedia={['EMAIL', 'WHATSAPP']}
        tersimpan={tersimpan}
        bawaan={{
          EMAIL: naskahBawaan({ jenis, saluran: 'EMAIL' }),
          WHATSAPP: naskahBawaan({ jenis, saluran: 'WHATSAPP' }),
        }}
        contoh={contoh}
        namaTes={namaTes}
      />
    </div>
  );
}

/**
 * Undangan interview — saklar Email | WhatsApp (26 Oktober 2026).
 * WhatsApp = pustaka variasi yang sudah ada (`wa_templates`); Email = satu
 * template umum di `template_kiriman`, teks awalnya dari template WhatsApp
 * default (`naskahEmailInterview()` — sumber yang SAMA dengan pengirimnya).
 */
async function TabInterview({ kanal }: { kanal: 'email' | 'wa' }) {
  const saklar = (
    <div className="mb-4 inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5" role="tablist" aria-label="Saluran">
      {(
        [
          ['email', 'Email'],
          ['wa', 'WhatsApp'],
        ] as const
      ).map(([k, teks]) => (
        <Link
          key={k}
          href={`/hrd/template-pesan?tab=interview${k === 'email' ? '&kanal=email' : ''}`}
          aria-current={kanal === k ? 'page' : undefined}
          className={`rounded-md px-3.5 py-1.5 text-isi font-medium no-underline ${
            kanal === k ? 'bg-white text-brand-800 shadow-sm' : 'text-tinta-redup hover:text-tinta'
          }`}
        >
          {teks}
        </Link>
      ))}
    </div>
  );

  if (kanal === 'email') {
    const [templates, namaTes, contohLowongan, naskah] = await Promise.all([
      daftarTemplatePesan('UNDANGAN_INTERVIEW'),
      namaTesDb(),
      prisma.position.findFirst({
        where: { isActive: true },
        select: { name: true, jabatan: true, posisi: true },
        orderBy: { name: 'asc' },
      }),
      naskahEmailInterview(),
    ]);
    const tersimpan: Partial<Record<SaluranKiriman, TersimpanTampil>> = {};
    for (const t of templates) tersimpan[t.saluran] = tampil(t);
    // Jadwal contoh: besok pukul 09.00 WIB.
    const besok = new Date(Date.now() + 24 * 3600_000);
    besok.setUTCHours(2, 0, 0, 0);
    const contoh: DataKiriman = {
      ...dataUndanganInterview({
        nama: NAMA_CONTOH_PRATINJAU,
        posisi: contohLowongan ? sebutanLowongan(contohLowongan) : null,
        mulai: besok,
        lokasi: 'Kantor Infarm',
      }),
    };
    return (
      <div>
        {saklar}
        {naskah.sumber !== 'TERSIMPAN' && (
          <p className="mb-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
            Belum ada template email tersimpan. Yang terkirim sekarang:{' '}
            <strong>
              {naskah.sumber === 'WHATSAPP'
                ? 'teks template WhatsApp interview yang default'
                : 'naskah bawaan aplikasi'}
            </strong>{' '}
            — itulah isi kotak di bawah. Catatan jadwal dan tautan form data diri selalu ditempel otomatis di
            bawahnya.
          </p>
        )}
        <PenyuntingTemplate
          jenis="UNDANGAN_INTERVIEW"
          positionId={null}
          sasaran="Umum"
          saluranTersedia={['EMAIL']}
          tersimpan={tersimpan}
          bawaan={{ EMAIL: { perihal: naskah.perihal, isi: naskah.isi } }}
          contoh={contoh}
          namaTes={namaTes}
        />
      </div>
    );
  }

  // Kalau tabelnya/kolom barunya belum ada (migrasi belum jalan), layar
  // menyebutkannya alih-alih gagal.
  let templates: TemplateWaTampil[] = [];
  let tersedia = true;
  try {
    templates = await daftarTemplateWa('UNDANGAN_INTERVIEW');
  } catch {
    tersedia = false;
  }
  // Nama asli tes dari database — pemeriksa yang sama dengan server (K4).
  return (
    <div>
      {saklar}
      <TemplateWaManager templates={templates} tersedia={tersedia} namaTes={await namaTesDb()} />
    </div>
  );
}
