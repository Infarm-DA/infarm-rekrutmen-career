import Link from 'next/link';
import { lingkunganUji } from '@/lib/lingkungan';
import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { formatDateTime } from '@/lib/labels';
import { bacaBagianCfit, hurufOpsi } from '@/lib/cfit';
import { definisiBank, lebarBerkasRepo, type SumberGambarCfit } from '@/lib/cfit-gambar';
import { storageGambar } from '@/lib/cfit-gambar-storage';
import { bacaCatatan, namaPengguna } from '@/lib/catatan-pengaturan';
import { Kartu } from '../../_ui/Kartu';
import { KELAS_TAUTAN } from '../../_ui/Isian';
import BankSoalCfit, { type SoalBank } from './BankSoalCfit';

export const dynamic = 'force-dynamic';

/**
 * Psikotes → Tes CFIT → Bank soal (Tahap H6, mockup `PS-CFIT`).
 *
 * Semua HRD MELIHAT gambar soal — yang sama sudah terbaca di halaman hasil.
 * Membuka kunci dan mengganti gambar hanya admin (keputusan HRD 27 Oktober
 * 2026: untuk sekarang; HRD biasa menyusul), dan route-nya yang menjaga.
 *
 * **Kunci jawaban TIDAK dimuat di sini.** Select pilihan hanya `optionKey` —
 * `weight` (tempat kuncinya) sengaja tidak disebut. Kunci keluar hanya lewat
 * `POST /api/hrd/psikotes/cfit/kunci`, yang mencatat pembukaannya.
 */
const SOAL_SELECT = {
  itemNumber: true,
  payload: true,
  options: { select: { optionKey: true }, orderBy: { displayOrder: 'asc' } },
} satisfies Prisma.TestItemSelect;

const GAMBAR_SELECT = {
  id: true,
  itemNumber: true,
  lebar: true,
  tinggi: true,
  berlaku: true,
  asal: true,
  alasan: true,
  dibuatOlehId: true,
  createdAt: true,
} satisfies Prisma.GambarSoalCfitSelect;

export default async function BankSoalCfitPage(
  props: {
    searchParams: Promise<{ bank?: string; bagian?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const user = await requireHrd();
  const admin = user.role === UserRole.ADMIN;
  const bank: SumberGambarCfit = searchParams.bank === 'contoh' ? 'CONTOH' : 'ASLI';

  const [defAsli, defContoh] = await Promise.all([definisiBank('ASLI'), definisiBank('CONTOH')]);
  const def = bank === 'CONTOH' ? defContoh : defAsli;
  if (!def) {
    return (
      <Kartu className="p-10 text-center text-isi text-tinta-redup">
        {bank === 'CONTOH'
          ? 'Bank soal contoh CFIT belum diimpor (npm run import:cfit-contoh).'
          : 'Definisi Tes CFIT belum ada. Jalankan npm run db:seed lalu npm run import:cfit.'}
      </Kartu>
    );
  }

  const [definisi, soal, gambar, catatan] = await Promise.all([
    prisma.testDefinition.findUniqueOrThrow({
      where: { id: def.id },
      select: { name: true, version: true, config: true },
    }),
    prisma.testItem.findMany({
      where: { testDefinitionId: def.id, isActive: true },
      orderBy: { itemNumber: 'asc' },
      select: SOAL_SELECT,
    }),
    prisma.gambarSoalCfit
      .findMany({ where: { testDefinitionId: def.id }, orderBy: { createdAt: 'desc' }, select: GAMBAR_SELECT })
      .catch(() => null),
    bacaCatatan(['KUNCI_CFIT_DIBUKA'], 5),
  ]);

  // Bank contoh menyalin bagian dari CFIT asli (importer-nya), jadi config-nya sendiri.
  const bagian = bacaBagianCfit(definisi.config);
  const nama = await namaPengguna((gambar ?? []).map((g) => g.dibuatOlehId));
  const tersimpan = (gambar ?? []).length > 0;

  const daftar: SoalBank[] = await Promise.all(
    soal.map(async (s) => {
      const p = (s.payload ?? {}) as { bagian?: unknown; nomorDiBagian?: unknown };
      const versi = (gambar ?? []).filter((g) => g.itemNumber === s.itemNumber);
      const berlaku = versi.find((g) => g.berlaku) ?? null;
      const jumlahOpsi = s.options.length;
      return {
        itemNumber: s.itemNumber,
        bagian: typeof p.bagian === 'number' ? p.bagian : null,
        nomorDiBagian: typeof p.nomorDiBagian === 'number' ? p.nomorDiBagian : null,
        huruf: jumlahOpsi > 0 ? `${hurufOpsi(0).toLowerCase()}–${hurufOpsi(jumlahOpsi - 1).toLowerCase()}` : '—',
        gambar: berlaku
          ? {
              id: berlaku.id,
              lebar: berlaku.lebar,
              tinggi: berlaku.tinggi,
              diganti:
                berlaku.asal === 'GANTI'
                  ? {
                      pada: formatDateTime(berlaku.createdAt),
                      oleh: berlaku.dibuatOlehId ? (nama.get(berlaku.dibuatOlehId) ?? 'akun yang sudah dihapus') : 'lewat terminal',
                    }
                  : null,
            }
          : null,
        lebarRepo: berlaku ? null : await lebarBerkasRepo(s.itemNumber, bank),
        riwayat: versi.map((g) => ({
          id: g.id,
          berlaku: g.berlaku,
          lebar: g.lebar,
          tinggi: g.tinggi,
          pada: formatDateTime(g.createdAt),
          oleh: g.dibuatOlehId ? (nama.get(g.dibuatOlehId) ?? 'akun yang sudah dihapus') : 'lewat terminal',
          asal: g.asal,
          alasan: g.alasan,
        })),
      };
    }),
  );

  const kunciTerakhir = catatan[0] ?? null;

  return (
    <div className="space-y-4">
      <p className="text-meta text-tinta-redup">
        <Link href="/hrd/psikotes?tab=tes" className={KELAS_TAUTAN}>
          Psikotes
        </Link>{' '}
        / {definisi.name} / Bank soal
      </p>
      <BankSoalCfit
        bank={bank}
        judul={`Bank soal ${definisi.name}`}
        ringkas={
          bank === 'CONTOH'
            ? `soal contoh · ${soal.length} soal · tanpa kunci`
            : `versi ${definisi.version} · ${soal.length} soal · ${bagian.length} bagian`
        }
        testDefinitionId={def.id}
        bagian={bagian.map((b) => ({ nomor: b.nomor, label: b.label, detik: b.detik, jumlahJawaban: b.jumlahJawaban }))}
        soal={daftar}
        jumlahContoh={defContoh ? await prisma.testItem.count({ where: { testDefinitionId: defContoh.id, isActive: true } }) : 0}
        admin={admin}
        tabelSiap={gambar !== null}
        tersimpan={tersimpan}
        storageSiap={storageGambar() !== null}
        lingkunganUji={lingkunganUji()}
        kunciTerakhir={kunciTerakhir ? `${kunciTerakhir.oleh} · ${formatDateTime(kunciTerakhir.pada)}` : null}
        bagianAwal={Number(searchParams.bagian) || 1}
      />
    </div>
  );
}
