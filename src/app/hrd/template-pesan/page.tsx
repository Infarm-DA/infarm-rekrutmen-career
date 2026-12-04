import Link from 'next/link';
import { ModePrescreening, Prisma } from '@prisma/client';
import { requireHrd } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { daftarTemplateWa } from '@/lib/template-wa-store';
import { daftarTemplatePesan, namaTesDb, type TemplatePesanTersimpan } from '@/lib/kiriman';
import { bahanPesanWa } from '@/lib/prescreening-wa';
import { sebutanLowongan, statusLowongan } from '@/lib/lowongan';
import { opsiLowongan, pisahLowongan } from '@/lib/lowongan-pilihan';
import {
  NAMA_CONTOH_PRATINJAU,
  naskahBawaan,
  sebutanVersi,
  TAUTAN_CONTOH_PRATINJAU,
  type DataKiriman,
  type SaluranKiriman,
} from '@/lib/template-kiriman';
import { ringkasSemuaLowongan } from '@/lib/screening-paket';
import { hitungLolosCvPerLowongan, hitungTesTeknisLama } from '@/lib/hitung-tab';
import { PageHeader } from '../_ui/StatTile';
import { Kartu } from '../_ui/Kartu';
import { Lencana } from '../_ui/Lencana';
import PenyuntingTemplate, { type TersimpanTampil, type VersiTampil } from './PenyuntingTemplate';
import type { SumberSalin } from './SalinVersi';
import DaftarLowonganTemplate, { type ButirLowonganTemplate } from './DaftarLowonganTemplate';
import { KartuUmum } from './KartuUmum';
import PenyuntingInterview from './PenyuntingInterview';
import { naskahEmailInterview } from '@/lib/naskah-interview';
import { dataUndanganInterview } from '@/lib/template-wa';
import { rapikanTemplateInterviewLama } from '@/lib/surat-interview';
import { muatSatu } from '@/lib/pengaturan-db';
import { UserRole } from '@prisma/client';
import { SuratInternalManager } from './SuratInternal';
import { bacaSuratInternalTersimpan } from '@/lib/surat-internal-db';
import { bolehUbahTemplate, type JenisTemplateHak } from '@/lib/hak-template';
import { TemplateBacaSaja, type BagianBacaSaja } from './TemplateBacaSaja';

export const dynamic = 'force-dynamic';

type Tab = 'prescreening' | 'psikotes' | 'tes-teknis' | 'interview' | 'tidak-lolos' | 'surat-internal';

/**
 * Navigasi tegak "Jenis pesan" (mockup TP-Prescreening / TP-Psikotes). Tinggal
 * di ALAMAT (`?tab=`), seperti sub-tab halaman penunjang lain.
 */
const JENIS_PESAN: { kunci: Tab; judul: string; keterangan: string }[] = [
  { kunci: 'prescreening', judul: 'Prescreening', keterangan: 'WhatsApp · versi per lowongan, dirotasi' },
  {
    kunci: 'psikotes',
    judul: 'Undangan psikotes & tes teknis',
    keterangan: 'Email · WhatsApp beberapa versi, dirotasi · isinya mengikuti lowongan',
  },
  // Alur lama (tautan /s/ dari tab "Tes teknis (alur lama)") — sesi gabung memakai template di atas.
  { kunci: 'tes-teknis', judul: 'Tes teknis (alur lama)', keterangan: 'Email · WhatsApp · link ujian alur lama' },
  { kunci: 'interview', judul: 'Undangan interview', keterangan: 'Email · WhatsApp beberapa versi, dirotasi' },
  { kunci: 'tidak-lolos', judul: 'Tidak lolos', keterangan: 'Email · WhatsApp beberapa versi · semua tahap' },
  // Surat ke penilai, HRD, dan user — bukan ke kandidat (3 Desember 2026). Admin saja mengubah.
  { kunci: 'surat-internal', judul: 'Surat internal', keterangan: 'Email ke penilai, HRD & user · admin saja' },
];

/**
 * Jenis template tiap tab — dasar hak ubah (putaran 3, keputusan #10). HRD biasa
 * melihat lencana "Admin" dan isi baca saja pada tab yang bukan prescreening.
 */
const JENIS_TAB: Record<Tab, JenisTemplateHak> = {
  prescreening: 'PRESCREENING_WA',
  psikotes: 'PSIKOTES',
  'tes-teknis': 'UJIAN',
  interview: 'UNDANGAN_INTERVIEW',
  'tidak-lolos': 'PENOLAKAN',
  'surat-internal': 'SURAT_INTERNAL',
};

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

/** Tanggal tenggat contoh untuk pratinjau: N hari dari sekarang (Pengaturan → Batas waktu), WIB. */
function tenggatContoh(hari: number): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(
    new Date(Date.now() + hari * 24 * 3600 * 1000),
  );
}

function tampil(t: TemplatePesanTersimpan): TersimpanTampil {
  return { perihal: t.perihal, isi: t.isi, diubahPada: t.diubahPada, diubahOleh: t.diubahOleh };
}

/** Versi WhatsApp tersimpan, urut A, B, C (27 Oktober 2026). */
function versiDari(templates: TemplatePesanTersimpan[]): VersiTampil[] {
  return templates
    .filter((t) => t.saluran === 'WHATSAPP')
    .sort((a, b) => a.varian - b.varian)
    .map((t) => ({ ...tampil(t), id: t.id, varian: t.varian, judul: t.judul, aktif: t.aktif }));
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
export default async function TemplatePesanPage(
  props: {
    searchParams: Promise<{ tab?: string; lowongan?: string; ditutup?: string; kanal?: string; surat?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const pengguna = await requireHrd();
  const tab: Tab = JENIS_PESAN.some((j) => j.kunci === searchParams.tab) ? (searchParams.tab as Tab) : 'prescreening';
  // T033: template "Tes teknis (alur lama)" hanya tampil di daftar selama masih
  // ada kandidat di tab itu. Alamat ?tab=tes-teknis tetap bisa dibuka.
  const adaAlurLama =
    tab === 'tes-teknis' ||
    (await hitungTesTeknisLama(new Map((await ringkasSemuaLowongan()).map((l) => [l.id, l.memakai]))).catch(() => 1)) > 0;
  const jenisTampil = JENIS_PESAN.filter((j) => j.kunci !== 'tes-teknis' || adaAlurLama);
  const admin = pengguna.role === UserRole.ADMIN;
  /** Tab ini boleh diubah akun yang sedang masuk? Layar saja — route-nya yang menjaga. */
  const boleh = (t: Tab) => bolehUbahTemplate(pengguna.role, JENIS_TAB[t]);

  return (
    <div>
      <PageHeader
        judul="Template pesan"
        lencana="penyiapan"
        keterangan="Bunyi bawaan setiap pesan yang dikirim ke kandidat. Saat mengirim, HRD masih bisa menyunting untuk pengiriman itu saja."
      />
      {/* items-start: tanpa itu kolom kanan ikut setinggi kolom terpanjang dan
          kartu penyunting meregang, mendorong pratinjau jauh ke bawah (H-10). */}
      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Jenis pesan" className="flex flex-col">
          <span className="mb-2 text-meta font-semibold text-jendela-abu">Jenis pesan</span>
          {jenisTampil.map((j) => {
            const kunciAdmin = !boleh(j.kunci);
            return (
            <Link
              key={j.kunci}
              href={`/hrd/template-pesan?tab=${j.kunci}`}
              aria-current={j.kunci === tab ? 'page' : undefined}
              className={`flex flex-col rounded-xl border p-3 text-jendela-teks no-underline hover:text-jendela-teks ${
                j.kunci === tab ? 'border-jendela-hijau bg-jendela-kartu-aktif' : 'border-transparent hover:bg-jendela-panel'
              }`}
            >
              <span>
                <strong className="text-dasar font-bold">{j.judul}</strong>
                {/* Lencana "Admin" (mockup TemplateHrdBiasa) — hanya untuk HRD biasa. Arang + putih sejak
                    uji Preview 8 (4 Desember 2026): abu-abu menyatu dengan latar hijau muda. */}
                {kunciAdmin && (
                  <span data-lencana-admin className="ml-1.5 inline-block rounded-full bg-arang px-2 py-0.5 align-[1px] text-label font-semibold text-white">
                    Admin
                  </span>
                )}
              </span>
              <span className="text-meta text-jendela-abu">
                {/* "· admin saja" tidak diulang di samping lencananya. */}
                {kunciAdmin ? j.keterangan.replace(/ · admin saja$/, '') : j.keterangan}
              </span>
            </Link>
            );
          })}
        </nav>
        <div className="min-w-0">
          {tab === 'prescreening' && <TabPrescreening pilih={searchParams.lowongan} tampilDitutup={searchParams.ditutup === '1'} />}
          {tab === 'psikotes' && <TabUmum jenis="PSIKOTES" bacaSaja={!boleh('psikotes')} />}
          {tab === 'tidak-lolos' && <TabUmum jenis="PENOLAKAN" bacaSaja={!boleh('tidak-lolos')} />}
          {tab === 'tes-teknis' && <TabUmum jenis="UJIAN" bacaSaja={!boleh('tes-teknis')} />}
          {tab === 'interview' && (
            <TabInterview kanal={searchParams.kanal === 'wa' ? 'wa' : 'email'} bacaSaja={!boleh('interview')} />
          )}
          {tab === 'surat-internal' && <TabSuratInternal surat={searchParams.surat} bolehUbah={admin && boleh('surat-internal')} />}
        </div>
      </div>
    </div>
  );
}

const WAKTU_SURAT = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Surat internal (3 Desember 2026): jadwal untuk penilai & HRD, pembatalan, hasil ke user. */
async function TabSuratInternal({ surat, bolehUbah }: { surat?: string; bolehUbah: boolean }) {
  // ?surat=jadwal|batal|hasil — peta yang sama dengan chip di SuratInternal.tsx.
  const aktif = ({ jadwal: 'JADWAL_INTERNAL', batal: 'PEMBATALAN_INTERVIEW', hasil: 'HASIL_KE_USER' } as const)[surat as 'jadwal'] ?? 'JADWAL_INTERNAL';
  const baris = await bacaSuratInternalTersimpan();
  const tersimpan = Object.fromEntries(
    Object.entries(baris).map(([k, v]) => [k, { template: v.template, terakhir: v.pada ? `${v.oleh ?? 'admin'} · ${WAKTU_SURAT.format(v.pada)} WIB` : null }]),
  ) as Parameters<typeof SuratInternalManager>[0]['tersimpan'];
  return <SuratInternalManager aktif={aktif} tersimpan={tersimpan} bolehUbah={bolehUbah} />;
}

/** Prescreening (WA): satu baris per lowongan bermode WhatsApp. */
async function TabPrescreening({ pilih, tampilDitutup }: { pilih?: string; tampilDitutup: boolean }) {
  const [semuaLowongan, templates, namaTes, ringkas] = await Promise.all([
    prisma.position.findMany({
      where: { modePrescreening: ModePrescreening.WHATSAPP },
      select: LOWONGAN_PRESCREENING,
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    }),
    daftarTemplatePesan('PRESCREENING_WA'),
    namaTesDb(),
    ringkasSemuaLowongan(),
  ]);
  // Versi per lowongan (27 Oktober 2026) — seluruh versi, aktif & nonaktif.
  const versiPer = new Map<string, VersiTampil[]>();
  for (const t of templates) {
    if (!t.positionId) continue;
    versiPer.set(t.positionId, [...(versiPer.get(t.positionId) ?? []), ...versiDari([t])]);
  }
  for (const [k, v] of versiPer) versiPer.set(k, v.sort((a, b) => a.varian - b.varian));
  const sekarang = new Date();
  const ringkasPer = new Map(ringkas.map((l) => [l.id, l]));
  const berstatus = semuaLowongan.map((l) => ({
    ...l,
    status: statusLowongan({ aktif: l.isActive, openAt: l.openAt, closeAt: l.closeAt }, sekarang),
  }));
  const { ditutup } = pisahLowongan(berstatus);
  // Lowongan DITUTUP disembunyikan secara bawaan (M1) — KECUALI yang masih
  // punya kandidat di Lolos CV (27 Oktober 2026): pesan prescreeningnya masih
  // terkirim ke mereka. Yang sedang dibuka lewat `?lowongan=` tetap tampil.
  const lolosCvPer = await hitungLolosCvPerLowongan(
    ditutup.map((l) => l.id),
    new Map(ringkas.map((l) => [l.id, l.memakai])),
    sekarang,
  );
  const masihDipakai = ditutup.filter((l) => (lolosCvPer.get(l.id) ?? 0) > 0).map((l) => l.id);
  const lowongan = tampilDitutup ? berstatus : opsiLowongan(berstatus, [pilih, ...masihDipakai]);
  const tersembunyi = ditutup.filter((l) => !lowongan.includes(l)).length;
  // Lowongan yang memakai prescreening tapi belum punya versi aktif — sama dengan
  // tanda "belum bisa dikirimi" di daftar. Lowongan tanpa soal & tanpa template
  // memang tidak memakai prescreening, jadi tidak dihitung kurang (T03).
  const perluTemplate = (id: string) => {
    const versi = versiPer.get(id) ?? [];
    const tanpaPrescreening = versi.length === 0 && !(ringkasPer.get(id)?.prescreening.length ?? 0);
    return !versi.some((v) => v.aktif) && !tanpaPrescreening;
  };
  // Review HRD 1 Desember 2026 (#11): dibuka tanpa memilih lowongan → lowongan
  // pertama yang BELUM punya template, supaya yang perlu dikerjakan langsung
  // terbuka. Semua sudah punya → lowongan pertama, seperti dulu.
  const terpilih =
    lowongan.find((l) => l.id === pilih) ?? (pilih ? null : lowongan.find((l) => perluTemplate(l.id))) ?? lowongan[0] ?? null;
  const bahan = terpilih ? await bahanPesanWa(terpilih.id) : null;
  const terpilihDitutup = terpilih ? ditutup.some((l) => l.id === terpilih.id) : false;
  // Sumber "Salin dari lowongan lain": lowongan mode WA lain yang punya versi
  // — termasuk yang ditutup.
  const sumberSalin: SumberSalin[] = berstatus
    .filter((l) => l.id !== terpilih?.id && (versiPer.get(l.id)?.length ?? 0) > 0)
    .map((l) => ({
      positionId: l.id,
      nama: sebutanLowongan(l),
      ditutup: ditutup.includes(l),
      versi: (versiPer.get(l.id) ?? []).map((v) => ({
        id: v.id,
        sebutan: sebutanVersi(v),
        aktif: v.aktif,
        cuplikan: v.isi.replace(/\s+/g, ' ').slice(0, 120),
      })),
    }));

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[250px_minmax(0,1fr)]">
      <Kartu className="h-fit p-3">
        <p className="m-0 text-meta font-semibold text-jendela-abu">Template prescreening</p>
        {lowongan.length === 0 ? (
          <p className="mt-2 text-meta text-tinta-redup">
            Belum ada lowongan dengan prescreening lewat WhatsApp. Mode prescreening dipilih di Pengaturan lowongan →
            Rincian lowongan.
          </p>
        ) : (
          <DaftarLowonganTemplate
            terpilihId={terpilih?.id ?? null}
            butir={lowongan.map((l): ButirLowonganTemplate => {
              const versi = versiPer.get(l.id) ?? [];
              const aktif = versi.filter((v) => v.aktif).length;
              const ada = aktif > 0;
              const tutup = ditutup.includes(l);
              const diLolosCv = lolosCvPer.get(l.id) ?? 0;
              // Uji akhir 21 Nov 2026 (T03): lowongan tanpa form prescreening dan tanpa template memang
              // TIDAK memakai prescreening — label netral, bukan "belum bisa dikirimi".
              const tanpaPrescreening = versi.length === 0 && !(ringkasPer.get(l.id)?.prescreening.length ?? 0);
              // `kurang` = perluTemplate() — satu aturan dengan pilihan bawaan di atas.
              return {
                id: l.id,
                nama: sebutanLowongan(l),
                keadaan: ada
                  ? `${aktif} versi aktif${versi.length > aktif ? ` · ${versi.length - aktif} nonaktif` : ''}`
                  : tanpaPrescreening
                    ? 'tidak memakai prescreening (template baru membuatnya memakai)'
                    : versi.length > 0
                      ? 'tidak ada versi aktif, belum bisa dikirimi prescreening'
                      : 'belum ada template, belum bisa dikirimi prescreening',
                kurang: perluTemplate(l.id),
                ditutup: tutup ? (diLolosCv > 0 ? `${diLolosCv} kandidat masih di Lolos CV` : 'tidak ada kandidat di Lolos CV') : null,
              };
            })}
          />
        )}
        {(tampilDitutup ? ditutup.length > 0 : tersembunyi > 0) && (
          <Link
            href={`/hrd/template-pesan?tab=prescreening${pilih ? `&lowongan=${encodeURIComponent(pilih)}` : ''}${tampilDitutup ? '' : '&ditutup=1'}`}
            className="mt-2 block text-meta text-jendela-abu no-underline hover:text-jendela-abu"
          >
            {tampilDitutup ? (
              <span className="text-jendela-hijau underline">Sembunyikan lowongan ditutup</span>
            ) : (
              <>
                {tersembunyi} lowongan ditutup tanpa kandidat di Lolos CV tidak ditampilkan ·{' '}
                <span className="text-jendela-hijau underline">Tampilkan</span>
              </>
            )}
          </Link>
        )}
        <p className="m-0 mt-1 text-meta text-jendela-samar">
          Tidak ada template umum. Lowongan lewat aplikasi tidak tampil di sini.
        </p>
      </Kartu>
      {terpilih && bahan ? (
        <PenyuntingTemplate
          key={terpilih.id}
          jenis="PRESCREENING_WA"
          positionId={terpilih.id}
          sasaran={sebutanLowongan(terpilih)}
          saluranTersedia={['WHATSAPP']}
          tersimpan={{}}
          versiWa={versiPer.get(terpilih.id) ?? []}
          sumberSalin={sumberSalin}
          lowonganDitutup={terpilihDitutup ? { kandidatLolosCv: lolosCvPer.get(terpilih.id) ?? 0 } : null}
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

/**
 * Isi baca-saja satu jenis template umum (putaran 3): email yang berlaku, lalu
 * setiap versi WhatsApp (nonaktif ditandai). Belum pernah disimpan = bawaan.
 */
function bagianBacaSaja(
  jenis: 'PSIKOTES' | 'PENOLAKAN' | 'UJIAN',
  email: TersimpanTampil | null,
  versi: VersiTampil[],
): BagianBacaSaja[] {
  const bawaanEmail = naskahBawaan({ jenis, saluran: 'EMAIL' });
  const bawaanWa = naskahBawaan({ jenis, saluran: 'WHATSAPP' });
  return [
    email
      ? { saluran: 'Email', perihal: email.perihal, isi: email.isi }
      : { saluran: 'Email', perihal: bawaanEmail.perihal, isi: bawaanEmail.isi, catatan: 'bawaan aplikasi' },
    ...(versi.length > 0
      ? versi.map((v) => ({ saluran: `WhatsApp · ${sebutanVersi(v)}`, isi: v.isi, catatan: v.aktif ? null : 'nonaktif' }))
      : [{ saluran: 'WhatsApp', isi: bawaanWa.isi, catatan: 'bawaan aplikasi' }]),
  ];
}

/** Undangan psikotes & tidak lolos: satu template umum per saluran. */
async function TabUmum({ jenis, bacaSaja }: { jenis: 'PSIKOTES' | 'PENOLAKAN' | 'UJIAN'; bacaSaja: boolean }) {
  const batasWaktu = await muatSatu('BATAS_WAKTU');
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
  for (const t of templates) if (t.saluran === 'EMAIL') tersimpan.EMAIL = tampil(t);
  const contoh: DataKiriman = {
    nama: NAMA_CONTOH_PRATINJAU,
    // Posisi contoh dari lowongan sungguhan yang sedang dibuka — bukan nama
    // karangan. Tanpa lowongan, penandanya tampil kosong di pratinjau.
    posisi: contohLowongan ? sebutanLowongan(contohLowongan) : null,
    tenggat: tenggatContoh(jenis === 'PSIKOTES' ? batasWaktu.linkTes : batasWaktu.linkAplikasi),
  };

  if (bacaSaja) {
    // HRD biasa (putaran 3): isi yang BERLAKU apa adanya — tersimpan, atau bawaan aplikasi.
    const judul = jenis === 'PSIKOTES' ? 'Undangan psikotes & tes teknis' : jenis === 'UJIAN' ? 'Tes teknis (alur lama)' : 'Tidak lolos';
    return <TemplateBacaSaja judul={judul} bagian={bagianBacaSaja(jenis, tersimpan.EMAIL ?? null, versiDari(templates))} />;
  }

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[250px_minmax(0,1fr)]">
      <KartuUmum
        judul={
          jenis === 'PSIKOTES'
            ? 'Template undangan psikotes & tes teknis'
            : jenis === 'UJIAN'
              ? 'Template tes teknis (alur lama)'
              : 'Template tidak lolos'
        }
        dipakai={jenis === 'PENOLAKAN' ? 'dipakai semua lowongan & semua tahap' : 'dipakai semua lowongan'}
        keterangan={
          jenis === 'PSIKOTES'
            ? 'Satu template untuk link psikotes dan tes teknis. {{isi_tes}} terisi menurut paket lowongan kandidat. Dipakai juga untuk "Kirim link tes teknis" dan Kirim ulang.'
            : jenis === 'UJIAN'
              ? 'Untuk kandidat alur lama yang tes teknisnya ditambahkan ke link lamanya ("Tambahkan tes teknis ke link" di tab "Tes teknis (alur lama)", atau Batalkan cadangan), termasuk Kirim ulang undangan mereka. Kandidat alur baru menerima tes teknis lewat template Undangan psikotes & tes teknis.'
              : 'Satu bunyi untuk tahap mana pun. Template per tahap belum tersedia.'
        }
      />
      <PenyuntingTemplate
        jenis={jenis}
        positionId={null}
        sasaran="Umum"
        saluranTersedia={['EMAIL', 'WHATSAPP']}
        tersimpan={tersimpan}
        versiWa={versiDari(templates)}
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
 * Undangan interview — disamakan dengan Undangan psikotes (26 Oktober 2026):
 * saklar Email | WhatsApp di pojok kanan atas kartu penyunting
 * (`PenyuntingInterview`). Email = satu template umum di `template_kiriman`
 * (PEMBUKA surat; rincian & penutup disusun `suratUndanganInterview()`);
 * WhatsApp = pustaka variasi `wa_templates`. Bawaannya Email; `?kanal=wa`
 * membuka WhatsApp.
 */
async function TabInterview({ kanal, bacaSaja }: { kanal: 'email' | 'wa'; bacaSaja: boolean }) {
  // Kalau tabelnya/kolom barunya belum ada (migrasi belum jalan), sisi
  // WhatsApp menyebutkannya alih-alih gagal.
  const [templates, namaTes, contohLowongan, naskah, waTemplates] = await Promise.all([
    daftarTemplatePesan('UNDANGAN_INTERVIEW'),
    namaTesDb(),
    prisma.position.findFirst({
      where: { isActive: true },
      select: { name: true, jabatan: true, posisi: true },
      orderBy: { name: 'asc' },
    }),
    naskahEmailInterview(),
    daftarTemplateWa('UNDANGAN_INTERVIEW').catch(() => null),
  ]);
  const tersimpan: Partial<Record<'EMAIL', TersimpanTampil>> = {};
  for (const t of templates) if (t.saluran === 'EMAIL') tersimpan.EMAIL = { ...tampil(t), isi: rapikanTemplateInterviewLama(t.isi) };
  if (bacaSaja) {
    // HRD biasa (putaran 3): email yang berlaku + variasi WhatsApp (`wa_templates`), baca saja.
    const bagian: BagianBacaSaja[] = [
      tersimpan.EMAIL
        ? { saluran: 'Email', perihal: tersimpan.EMAIL.perihal, isi: tersimpan.EMAIL.isi }
        : { saluran: 'Email', perihal: naskah.perihal, isi: naskah.isi, catatan: 'bawaan aplikasi' },
      ...(waTemplates ?? []).map((t, i) => {
        // Judul "Versi B" yang disimpan layar = tanpa judul (lihat PenyuntingInterview).
        const huruf = String.fromCharCode(65 + i);
        const judul = /^Versi [A-Z]$/.test(t.judul.trim()) ? '' : t.judul.trim();
        return { saluran: `WhatsApp · Versi ${huruf}${judul ? ` · ${judul}` : ''}`, isi: t.isi, catatan: t.aktif ? null : 'nonaktif' };
      }),
    ];
    return <TemplateBacaSaja judul="Undangan interview" bagian={bagian} />;
  }
  // Jadwal contoh: besok pukul 09.00 WIB.
  const besok = new Date(Date.now() + 24 * 3600_000);
  besok.setUTCHours(2, 0, 0, 0);
  const lokasi = 'Kantor Infarm';
  const masaFormulir = (await muatSatu('BATAS_WAKTU')).formulir;
  const contoh: DataKiriman = {
    ...dataUndanganInterview({
      nama: NAMA_CONTOH_PRATINJAU,
      posisi: contohLowongan ? sebutanLowongan(contohLowongan) : null,
      mulai: besok,
      lokasi,
      // Formulir contoh: alamat sengaja tidak tampak sah; batasnya = Pengaturan → Batas waktu (formulir).
      formulir: { link: TAUTAN_CONTOH_PRATINJAU, sampai: new Date(besok.getTime() + masaFormulir * 24 * 3600_000) },
    }),
  };
  return (
    <PenyuntingInterview
      kanalAwal={kanal === 'wa' ? 'WHATSAPP' : 'EMAIL'}
      email={{
        tersimpan,
        bawaan: { perihal: naskah.perihal, isi: naskah.isi },
        contoh,
        contohJadwal: { mulai: besok.toISOString(), lokasi },
      }}
      wa={{ templates: waTemplates ?? [], tersedia: waTemplates !== null }}
      namaTes={namaTes}
    />
  );
}
