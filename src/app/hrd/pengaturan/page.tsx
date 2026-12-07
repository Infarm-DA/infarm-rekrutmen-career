import { UserRole } from '@prisma/client';
import { requireHrd } from '@/lib/guards';
import { daftarHariLibur, perubahanTerakhirHariLibur } from '@/lib/hari-libur-simpan';
import { tanggalWib } from '@/lib/kalender-kerja';
import { PageHeader } from '../_ui/StatTile';
import { HariLiburManager, type BarisHariLibur } from './HariLiburManager';
import { BatasDiamManager, BatasWaktuManager, JamKerjaManager } from './PengaturanAngka';
import { muatPengaturan, namaPengubah } from '@/lib/pengaturan-db';
import { AlasanManager } from './AlasanManager';
import { hitungDipakai, muatAlasan, perubahanTerakhirAlasan } from '@/lib/alasan-db';
import type { KunciPengaturan } from '@/lib/pengaturan-aturan';
import { DaftarHitamManager } from './DaftarHitamManager';
import { daftarHitamTampil } from '@/lib/daftar-hitam-db';
import { prisma } from '@/lib/prisma';
import { AiManager } from './AiManager';
import { daftarPrompt, keadaanAi, pastikanPromptAwal, barisPengaturan, riwayatAi } from '@/lib/ai/ai-db';
import { ATURAN_BAWAAN } from '@/lib/ai/bawaan';

/** Tab sesudah Hari libur (3 Desember 2026, mockup `mockup-jam-kerja`). Tanpa `?tab=` = Hari libur. */
const TAB = [
  { kunci: null, teks: 'Hari libur' },
  { kunci: 'jam-kerja', teks: 'Jam kerja' },
  { kunci: 'batas-waktu', teks: 'Batas waktu' },
  { kunci: 'batas-diam', teks: 'Batas "diam"' },
  { kunci: 'alasan', teks: 'Alasan' },
  // Putaran 4: ADMIN SAJA — HRD biasa tidak melihat tabnya (hanya kapsul merah di baris kandidat).
  { kunci: 'daftar-hitam', teks: 'Blacklist' },
  // Putaran 5: semua HRD melihat; hanya admin mengubah (route `/api/hrd/ai` 403).
  { kunci: 'ai', teks: 'AI' },
] as const;
type KunciTab = (typeof TAB)[number]['kunci'];

export const dynamic = 'force-dynamic';

const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Pengaturan (fitur #1, bagian pertama: Hari libur — 3 Desember 2026, mockup
 * `kajian-pengaturan-2026-12-02/mockup-hari-libur/Main`). Semua HRD melihat;
 * hanya admin mengubah — tombolnya hanya untuk admin, dan route
 * `POST /api/hrd/hari-libur` yang menjaga (403). Tab lain menyusul.
 *
 * `?tahun=2028` memilih pil tahun (juga tahun yang belum punya baris — tujuan
 * tombol pengingat Desember); `&tambah=1` langsung membuka jendela Tambah.
 */
export default async function PengaturanPage({
  searchParams: sp,
}: {
  searchParams: Promise<{ tahun?: string; tambah?: string; tab?: string }>;
}) {
  const [user, searchParams] = await Promise.all([requireHrd(), sp]);
  const bolehUbah = user.role === UserRole.ADMIN;
  const dicari: KunciTab = TAB.find((t) => t.kunci !== null && t.kunci === searchParams.tab)?.kunci ?? null;
  // Daftar hitam untuk HRD biasa = alamat tidak dikenal → Hari libur (tidak ada isi yang bocor).
  const tab: KunciTab = dicari === 'daftar-hitam' && !bolehUbah ? null : dicari;
  if (tab === 'alasan') return <HalamanAlasan bolehUbah={bolehUbah} />;
  if (tab === 'daftar-hitam') return <HalamanDaftarHitam />;
  if (tab === 'ai') return <HalamanAi bolehUbah={bolehUbah} />;
  if (tab !== null) return <HalamanAngka tab={tab} bolehUbah={bolehUbah} />;
  // Tabel belum ada (migrasi belum jalan) → daftar kosong, halaman tetap terbuka.
  const [daftar, terakhir] = await Promise.all([
    daftarHariLibur().catch((e) => {
      console.error('[pengaturan] daftar hari libur gagal dibaca:', e);
      return [] as Awaited<ReturnType<typeof daftarHariLibur>>;
    }),
    perubahanTerakhirHariLibur().catch(() => null),
  ]);
  const baris: BarisHariLibur[] = daftar.map((b) => ({
    id: b.id,
    tanggal: b.tanggal,
    jenis: b.jenis,
    nama: b.nama,
    kantorMasuk: b.kantorMasuk,
    sumber: b.sumber,
    asal: b.asal,
  }));
  const hariIni = tanggalWib(new Date());
  const tahunMinta = /^\d{4}$/.test(searchParams.tahun ?? '') ? (searchParams.tahun as string) : null;

  return (
    <div>
      <PageHeader judul="Pengaturan" keterangan="Semua HRD bisa melihat. Hanya admin yang bisa mengubah." />
      <div className="mt-4">
        <BilahTabPengaturan aktif={null} admin={bolehUbah} />
      </div>
      <div className="mt-4">
        {/* `key` dari alamat: tombol pengingat "Isi hari libur {tahun}" yang ditekan DI halaman
            ini juga harus memilih tahunnya & membuka jendela (state awal dipasang ulang). */}
        <HariLiburManager
          key={`${tahunMinta ?? ''}|${searchParams.tambah ?? ''}`}
          baris={baris}
          bolehUbah={bolehUbah}
          hariIni={hariIni}
          tahunAwal={tahunMinta}
          bukaTambah={bolehUbah && searchParams.tambah === '1'}
          terakhir={terakhir ? `${terakhir.nama ?? 'terminal (isi awal)'} · ${WAKTU.format(terakhir.pada)} WIB` : null}
        />
      </div>
    </div>
  );
}

/**
 * Bilah tab mockup Main: 13px, hijau jendela, garis bawah 2px. Tautan biasa (`?tab=`) —
 * server component; Alasan, Kontak, dan Riwayat menyusul.
 */
function BilahTabPengaturan({ aktif, admin = false }: { aktif: KunciTab; admin?: boolean }) {
  return (
    <nav aria-label="Sub-tab pengaturan" className="flex gap-6 border-b border-jendela-garis-kepala">
      {TAB.filter((t) => admin || t.kunci !== 'daftar-hitam').map((t) => {
        const ini = t.kunci === aktif;
        return (
          <a
            key={t.teks}
            href={t.kunci ? `/hrd/pengaturan?tab=${t.kunci}` : '/hrd/pengaturan'}
            aria-current={ini ? 'page' : undefined}
            className={`py-2.5 text-isi no-underline ${
              ini ? 'border-b-2 border-jendela-hijau font-semibold text-jendela-hijau' : 'border-b-2 border-transparent text-jendela-abu hover:text-jendela-teks'
            }`}
          >
            {t.teks}
          </a>
        );
      })}
    </nav>
  );
}

/** Tab Jam kerja · Batas waktu · Batas "diam" — nilai dari `pengaturan` (gagal dibaca = bawaan). */
/** Tab Alasan (3 Desember 2026) — daftar gabungan (bawaan + `alasan_pilihan`), "Dipakai" per kode. */
async function HalamanAlasan({ bolehUbah }: { bolehUbah: boolean }) {
  const [daftar, dipakai, terakhir] = await Promise.all([
    muatAlasan(),
    hitungDipakai().catch(() => ({ TIDAK_LOLOS: {}, MUNDUR: {}, TOLAK_TAWARAN: {} })),
    perubahanTerakhirAlasan(),
  ]);
  return (
    <div>
      <PageHeader judul="Pengaturan" keterangan="Semua HRD bisa melihat. Hanya admin yang bisa mengubah." />
      <div className="mt-4">
        <BilahTabPengaturan aktif="alasan" admin={bolehUbah} />
      </div>
      <div className="mt-4">
        <AlasanManager
          daftar={daftar}
          dipakai={dipakai}
          bolehUbah={bolehUbah}
          terakhir={terakhir ? `${terakhir.nama ?? 'admin'} · ${WAKTU.format(terakhir.pada)} WIB` : null}
        />
      </div>
    </div>
  );
}

/** Tab Daftar hitam (putaran 4) — admin saja; pemanggil sudah memastikan perannya. */
async function HalamanDaftarHitam() {
  const [baris, catatan] = await Promise.all([
    daftarHitamTampil().catch((e) => {
      console.error('[pengaturan] daftar hitam gagal dibaca:', e);
      return [] as Awaited<ReturnType<typeof daftarHitamTampil>>;
    }),
    prisma.catatanPengaturan
      .findFirst({ where: { jenis: 'DAFTAR_HITAM' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true, olehId: true } })
      .catch(() => null),
  ]);
  const oleh = catatan?.olehId ? await prisma.hrdUser.findUnique({ where: { id: catatan.olehId }, select: { name: true } }).catch(() => null) : null;
  return (
    <div>
      <PageHeader judul="Pengaturan" keterangan="Semua HRD bisa melihat. Hanya admin yang bisa mengubah." />
      <div className="mt-4">
        <BilahTabPengaturan aktif="daftar-hitam" admin />
      </div>
      <div className="mt-4">
        <DaftarHitamManager
          sekarangIso={new Date().toISOString()}
          terakhir={catatan ? `${oleh?.name ?? 'admin'} · ${WAKTU.format(catatan.createdAt)} WIB` : null}
          baris={baris.map((b) => ({
            id: b.id,
            nama: b.nama,
            email: b.email,
            nomor: b.nomor,
            nik: b.nik,
            alasan: b.alasan,
            catatan: b.catatan,
            berlakuSampai: b.berlakuSampai?.toISOString() ?? null,
            dicabutPada: b.dicabutPada?.toISOString() ?? null,
            createdAt: b.createdAt.toISOString(),
            dibuatOleh: b.dibuatOleh,
          }))}
        />
      </div>
    </div>
  );
}

async function HalamanAngka({ tab, bolehUbah }: { tab: Exclude<KunciTab, null | 'alasan' | 'daftar-hitam' | 'ai'>; bolehUbah: boolean }) {
  const p = await muatPengaturan();
  const pengubah = await namaPengubah(p);
  const terakhir = (k: KunciPengaturan) => {
    const d = pengubah[k];
    return d ? `${d.nama ?? 'admin'} · ${WAKTU.format(d.pada)} WIB` : null;
  };
  // `key` = nilai tersimpan: sesudah Simpan (router.refresh) isian disusun ulang dari nilai baru.
  return (
    <div>
      <PageHeader judul="Pengaturan" keterangan="Semua HRD bisa melihat. Hanya admin yang bisa mengubah." />
      <div className="mt-4">
        <BilahTabPengaturan aktif={tab} admin={bolehUbah} />
      </div>
      <div className="mt-4">
        {tab === 'jam-kerja' && (
          <JamKerjaManager key={JSON.stringify(p.JAM_KERJA)} nilai={p.JAM_KERJA} bolehUbah={bolehUbah} terakhir={terakhir('JAM_KERJA')} />
        )}
        {tab === 'batas-waktu' && (
          <BatasWaktuManager key={JSON.stringify(p.BATAS_WAKTU)} nilai={p.BATAS_WAKTU} bolehUbah={bolehUbah} terakhir={terakhir('BATAS_WAKTU')} />
        )}
        {tab === 'batas-diam' && (
          <BatasDiamManager key={JSON.stringify(p.BATAS_DIAM)} nilai={p.BATAS_DIAM} bolehUbah={bolehUbah} terakhir={terakhir('BATAS_DIAM')} />
        )}
      </div>
    </div>
  );
}

/** Tab AI (putaran 5) — mockup AiPengaturan. Gagal membaca (migrasi belum jalan) = tampilan mati. */
async function HalamanAi({ bolehUbah }: { bolehUbah: boolean }) {
  await pastikanPromptAwal().catch((e) => console.error('[pengaturan] prompt awal AI gagal:', e));
  const [k, prompt, baris, riwayat] = await Promise.all([
    keadaanAi(),
    daftarPrompt().catch(() => []),
    barisPengaturan().catch(() => null),
    riwayatAi().catch(() => []),
  ]);
  const ids = [...new Set([...prompt.map((p) => p.dibuatOlehId), k.diubahOlehId].filter((x): x is string => !!x))];
  const nama = new Map((await prisma.hrdUser.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }).catch(() => [])).map((u) => [u.id, u.name]));
  return (
    <div>
      <PageHeader judul="Pengaturan" keterangan="Semua HRD bisa melihat. Hanya admin yang bisa mengubah." />
      <div className="mt-4">
        <BilahTabPengaturan aktif="ai" admin={bolehUbah} />
      </div>
      <div className="mt-4">
        <AiManager
          bolehUbah={bolehUbah}
          data={{
            nyala: k.nyala,
            penyedia: k.penyedia,
            model: k.model,
            kunciAkhir: k.kunciAkhir,
            bisaEnkripsi: k.bisaEnkripsi,
            aturanNama: k.aturanNama,
            aturanIsi: baris?.aturanIsi ?? ATURAN_BAWAAN,
            aturanBawaan: k.aturanBawaan,
            batasSen: k.batasSen,
            terpakaiSen: k.terpakaiSen,
            tingkat: k.tingkat,
            persen: k.persen,
            halangan: k.halangan,
            penyediaPilihan: k.penyediaPilihan,
            prompt: prompt.map((p) => ({
              versi: p.versi,
              isi: p.isi,
              keterangan: p.keterangan,
              aktif: p.aktif,
              aktifSejak: p.aktifSejak?.toISOString() ?? null,
              dibuatOleh: p.dibuatOlehId ? (nama.get(p.dibuatOlehId) ?? 'admin') : null,
              createdAt: p.createdAt.toISOString(),
            })),
            riwayat: riwayat.map((r) => ({ id: r.id, teks: teksRiwayatAi(r.sasaran, r.sesudah), oleh: r.oleh, pada: WAKTU.format(r.createdAt) })),
            terakhir: k.diubahPada ? `${(k.diubahOlehId && nama.get(k.diubahOlehId)) || 'admin'} · ${WAKTU.format(new Date(k.diubahPada))} WIB` : null,
            sekarangIso: new Date().toISOString(),
          }}
        />
      </div>
    </div>
  );
}

/** Satu baris riwayat tab AI — kunci API tidak pernah tercatat, hanya 4 huruf terakhir. */
function teksRiwayatAi(sasaran: string, sesudah: unknown): string {
  const s = (sesudah ?? {}) as Record<string, unknown>;
  const bagian = sasaran.split(':').pop();
  switch (bagian) {
    case 'saklar':
      return s.nyala ? 'saklar ke ON' : 'saklar ke OFF';
    case 'penyedia':
      return `penyedia & model: ${String(s.penyedia)} · ${String(s.model)}`;
    case 'kunci':
      return `mengganti kunci API${s.penyedia ? ` ${String(s.penyedia)}` : ''} (…${String(s.kunciAkhir)})`;
    case 'prompt':
      return `prompt versi ${String(s.versi)}`;
    case 'aturan':
      return `berkas aturan: ${String(s.nama)}`;
    case 'batas':
      return s.batasSen == null ? 'batas biaya: tanpa batas' : `batas biaya: US$ ${(Number(s.batasSen) / 100).toFixed(2).replace('.', ',')}`;
    default:
      return bagian ?? '';
  }
}
