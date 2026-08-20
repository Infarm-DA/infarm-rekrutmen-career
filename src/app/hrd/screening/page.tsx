import { requireHrd } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { daftarForm } from '@/lib/screening-store';
import { ISIAN_BAKU } from '@/lib/screening';
import { PageHeader } from '../_ui/StatTile';
import ScreeningManager, { type FormRingkas } from './ScreeningManager';

export const dynamic = 'force-dynamic';

/**
 * Penyusun form screening: naskah perjanjian awal + pertanyaan.
 *
 * Halaman ini ada karena HRD mengoperasikan aplikasi ini sepenuhnya lewat layar.
 * Menaruh naskah perjanjian sebagai berkas data yang masuk lewat importer —
 * seperti angka psikometri — berarti setiap perubahan satu kalimat menuntut
 * seseorang membuka terminal. Yang akan terjadi bukan naskah yang selalu mutakhir,
 * melainkan naskah yang tidak pernah diperbarui.
 *
 * Yang TIDAK ada di sini: pengiriman. Aplikasi tidak pernah mengirim WhatsApp
 * sendiri — HRD yang menekan kirim dari WhatsApp-nya sendiri. Lihat
 * `docs/rencana-pengembangan.md` Bagian A.
 */
export default async function ScreeningPage() {
  await requireHrd();

  const [semua, lowonganSiap, lowonganTotal] = await Promise.all([
    daftarForm(),
    // Daftar pilihan jenjang & posisi di form kandidat berasal dari halaman
    // Lowongan. Kalau belum ada satu pun yang dirinci, form terbit tapi
    // kandidat menemukan dua kotak pilihan yang kosong — dan itu tidak
    // memunculkan error apa pun.
    prisma.position.count({
      where: { isActive: true, jabatan: { not: null }, posisi: { not: null } },
    }),
    prisma.position.count({ where: { isActive: true } }),
  ]);

  const baris: FormRingkas[] = semua.map((f) => ({
    id: f.id,
    versi: f.version,
    judul: f.judul,
    naskah: f.naskah,
    labelSetuju: f.labelSetuju,
    labelTolak: f.labelTolak,
    pesanSelesai: f.pesanSelesai,
    terbitPada: f.publishedAt?.toISOString() ?? null,
    dipakai: f.isActive,
    disusunOleh: f.createdBy?.name ?? null,
    diubahPada: f.updatedAt.toISOString(),
    pertanyaan: f.pertanyaan.map((p) => ({
      label: p.label,
      bentuk: p.bentuk,
      hint: p.hint,
      pilihan: p.pilihan,
      wajib: p.wajib,
    })),
  }));

  return (
    <main className="w-full px-6 py-6 lg:px-8">
      <PageHeader
        judul="Form screening"
        keterangan="Naskah perjanjian awal beserta pertanyaan yang diisi kandidat sebelum tes."
      />

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
          Tautannya dikirim <strong>HRD sendiri lewat WhatsApp</strong> — aplikasi tidak pernah
          mengirimnya. Setelah kandidat menyetujui, jawabannya masuk ke sini untuk ditinjau; link tes
          baru dikirim sesudah itu, dan <strong>hanya lewat email</strong>.
        </p>
        <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
          Form yang sudah terbit <strong>tidak bisa disunting</strong>. Kandidat yang menekan “setuju”
          terikat pada naskah yang dia baca; kalau naskah itu bisa berubah sesudahnya, persetujuannya
          tidak membuktikan apa pun. Untuk mengubahnya, buat draf baru — versi lama tetap tersimpan.
        </p>
      </div>

      {lowonganSiap === 0 && (
        <p className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Belum ada lowongan yang dirinci.</strong> Dua kotak pilihan di form kandidat —
          jenjang jabatan dan posisi — isinya diambil dari halaman <strong>Lowongan</strong>. Selama
          belum ada yang dirinci, form ini boleh disusun dan diterbitkan, tetapi kandidat akan
          menemukan kedua kotak itu kosong. Rinci dulu {lowonganTotal > 0 ? `${lowonganTotal} lowongan yang masih dibuka` : 'lowongannya'} di sana.
        </p>
      )}

      <ScreeningManager
        baris={baris}
        isianBaku={ISIAN_BAKU.map((i) => ({ label: i.label, keterangan: i.keterangan }))}
      />
    </main>
  );
}
