import { prisma } from './prisma';
import { catatPengaturan, namaPengguna } from './catatan-pengaturan';
import { judulVideo, KUNCI_VIDEO, type KunciVideo } from './video-instruksi';
import { periksaTautanVideo } from './video-youtube';

/**
 * Tautan YouTube video instruksi di DATABASE (Tahap H4, 25 Oktober 2026) —
 * HANYA SERVER. Aturannya tetap di `video-youtube.ts` (murni).
 *
 * Sebelumnya berkas `prisma/data/video-youtube.json`, dan mengubahnya menuntut
 * deploy. Isinya dipindah sekali lewat migrasi `20261025120000_psikotes_pengaturan`
 * (keenamnya kosong saat itu), lalu berkasnya dibuang: dua sumber untuk satu
 * tautan pasti berselisih.
 */

export type TautanVideo = Record<KunciVideo, string | null>;

function kosongSemua(): TautanVideo {
  return Object.fromEntries(KUNCI_VIDEO.map((k) => [k, null])) as TautanVideo;
}

/**
 * Tautan keenam video. **TIDAK PERNAH MELEMPAR** — dipanggil halaman tes
 * kandidat. Gagal membaca (migrasi belum jalan, database tersendat) berarti
 * semua kosong, jadi urutannya jatuh ke berkas Supabase lalu tanpa video;
 * halaman tes tanpa video masih bisa dikerjakan, halaman tes yang gagal dibuka
 * tidak.
 */
export async function bacaTautanVideo(): Promise<TautanVideo> {
  const isi = kosongSemua();
  try {
    const baris = await prisma.videoYoutube.findMany({ select: { kunci: true, tautan: true } });
    for (const b of baris) {
      if ((KUNCI_VIDEO as string[]).includes(b.kunci)) isi[b.kunci as KunciVideo] = b.tautan;
    }
  } catch (e) {
    console.warn(`[video-tautan] ${e instanceof Error ? e.message : e}`);
  }
  return isi;
}

export type BarisVideoTersimpan = {
  kunci: KunciVideo;
  tautan: string | null;
  diubahOleh: string | null;
  diubahPada: Date | null;
};

/** Untuk layar admin: tautan beserta siapa & kapan terakhir mengubahnya. */
export async function daftarTautanVideo(): Promise<{ baris: BarisVideoTersimpan[]; terbaca: boolean }> {
  try {
    const rows = await prisma.videoYoutube.findMany();
    const nama = await namaPengguna(rows.map((r) => r.diubahOlehId));
    const per = new Map(rows.map((r) => [r.kunci, r]));
    return {
      terbaca: true,
      baris: KUNCI_VIDEO.map((k) => {
        const r = per.get(k);
        return {
          kunci: k,
          tautan: r?.tautan ?? null,
          diubahOleh: r?.diubahOlehId ? (nama.get(r.diubahOlehId) ?? 'akun yang sudah dihapus') : null,
          // Baris yang belum pernah disunting siapa pun tidak punya "terakhir
          // diubah" — tanggal migrasinya bukan perubahan oleh orang.
          diubahPada: r?.diubahOlehId ? r.updatedAt : null,
        };
      }),
    };
  } catch (e) {
    console.warn(`[video-tautan] ${e instanceof Error ? e.message : e}`);
    return {
      terbaca: false,
      baris: KUNCI_VIDEO.map((k) => ({ kunci: k, tautan: null, diubahOleh: null, diubahPada: null })),
    };
  }
}

export class TautanVideoError extends Error {}

/**
 * Menyimpan tautan yang BERUBAH saja, dalam satu transaksi beserta catatannya.
 *
 * Seluruh isian diperiksa lebih dulu dengan `periksaTautanVideo()` — satu yang
 * ditolak berarti tidak ada yang disimpan. Menyimpan sebagian membuat layar
 * yang menampilkan "belum bisa disimpan" pada satu baris ternyata sudah
 * mengubah lima baris lainnya.
 */
export async function simpanTautanVideo(
  isian: Partial<Record<KunciVideo, string>>,
  olehId: string,
): Promise<{ berubah: KunciVideo[] }> {
  const rapi = new Map<KunciVideo, string | null>();
  const ditolak: string[] = [];
  for (const [k, teks] of Object.entries(isian) as [KunciVideo, string][]) {
    const hasil = periksaTautanVideo(teks);
    if (hasil.kosong) rapi.set(k, null);
    else if ('tolak' in hasil) ditolak.push(`${judulVideo(k)}: ${hasil.tolak}`);
    else rapi.set(k, hasil.tautan);
  }
  if (ditolak.length > 0) throw new TautanVideoError(`Tidak ada yang disimpan. ${ditolak.join(' ')}`);

  return prisma.$transaction(async (tx) => {
    const lama = new Map(
      (await tx.videoYoutube.findMany({ select: { kunci: true, tautan: true } })).map((r) => [r.kunci, r.tautan]),
    );
    const berubah: KunciVideo[] = [];
    for (const [kunci, tautan] of rapi) {
      const sebelum = lama.get(kunci) ?? null;
      if (sebelum === tautan) continue;
      await tx.videoYoutube.upsert({
        where: { kunci },
        create: { kunci, tautan, diubahOlehId: olehId },
        update: { tautan, diubahOlehId: olehId },
      });
      await catatPengaturan(tx, {
        jenis: 'VIDEO_YOUTUBE',
        sasaran: kunci,
        sebelum: { tautan: sebelum },
        sesudah: { tautan },
        olehId,
      });
      berubah.push(kunci);
    }
    return { berubah };
  });
}
