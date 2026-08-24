import { requireHrd } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import {
  daftarForm,
  daftarJenisForm,
  daftarNaskah,
  kunciKeluarga,
} from '@/lib/screening-store';
import { ISIAN_BAKU, type JenisFormPilihan } from '@/lib/screening';
import { PageHeader } from '../_ui/StatTile';
import { Peringatan, Rincian } from '../_ui/Rincian';
import PustakaScreening from './PustakaScreening';
import type { KeluargaNaskah, VersiNaskah } from './NaskahManager';
import type { KeluargaForm, VersiForm } from './FormManager';

export const dynamic = 'force-dynamic';

/**
 * Pustaka naskah perjanjian & form screening.
 *
 * Halaman ini ada karena HRD mengoperasikan aplikasi ini sepenuhnya lewat layar.
 * Menaruh naskah perjanjian sebagai berkas data yang masuk lewat importer —
 * seperti angka psikometri — berarti setiap perubahan satu kalimat menuntut
 * seseorang membuka terminal. Yang akan terjadi bukan naskah yang selalu
 * mutakhir, melainkan naskah yang tidak pernah diperbarui.
 *
 * Sejak 22 Agustus 2026 isinya PUSTAKA, bukan satu form tunggal: HRD menyusun
 * beberapa naskah dan beberapa form, lalu memilih kombinasinya per lowongan di
 * `/hrd/lowongan`. Yang menentukan isi tautan satu kandidat adalah lowongan yang
 * dilamarnya, bukan "form yang sedang aktif".
 *
 * Yang TIDAK ada di sini: pengiriman. Tautannya dikirim dari halaman Progress
 * rekrutmen.
 */
export default async function ScreeningPage() {
  await requireHrd();

  const [naskah, form, jenisForm, lowonganSiap, lowonganTotal, lowonganTanpaNaskah] =
    await Promise.all([
      daftarNaskah(),
      daftarForm(),
      daftarJenisForm(),
    // Daftar pilihan jenjang & posisi di form kandidat berasal dari halaman
    // Lowongan. Kalau belum ada satu pun yang dirinci, tautan tetap terbit tapi
    // kandidat menemukan dua kotak pilihan yang kosong — dan itu tidak
    // memunculkan error apa pun.
      prisma.position.count({
        where: { isActive: true, jabatan: { not: null }, posisi: { not: null } },
      }),
      prisma.position.count({ where: { isActive: true } }),
      prisma.position.count({ where: { isActive: true, naskahId: null } }),
    ]);

  const pilihanJenis: JenisFormPilihan[] = jenisForm.map((j) => ({
    id: j.id,
    nama: j.nama,
    keterangan: j.keterangan,
    bawaan: j.bawaan,
  }));

  /**
   * Baris dikelompokkan per keluarga, versi terbaru di ATAS.
   *
   * Judul keluarga diambil dari versi aktif kalau ada, kalau tidak dari yang
   * paling baru: judul akarnya sendiri bisa sudah diperbaiki ejaannya di versi
   * berikutnya, dan yang harus dibaca HRD adalah judul yang berlaku sekarang.
   */
  const keluargaNaskah: KeluargaNaskah[] = [];
  const petaNaskah = new Map<string, VersiNaskah[]>();
  const lowonganPer = new Map<string, number>();

  for (const n of naskah) {
    const kunci = kunciKeluarga(n);
    const daftar = petaNaskah.get(kunci) ?? [];
    daftar.push({
      id: n.id,
      versi: n.version,
      judul: n.judul,
      naskah: n.naskah,
      labelSetuju: n.labelSetuju,
      labelTolak: n.labelTolak,
      pesanSelesai: n.pesanSelesai,
      terbitPada: n.publishedAt?.toISOString() ?? null,
      dipakai: n.isActive,
      disusunOleh: n.createdBy?.name ?? null,
      diubahPada: n.updatedAt.toISOString(),
      persetujuan: n._count.submissions,
    });
    petaNaskah.set(kunci, daftar);
    // Hanya baris akar yang bisa ditunjuk lowongan, jadi angkanya cuma ada di sana.
    if (n.akarId === null) lowonganPer.set(kunci, n._count.lowongan);
  }

  for (const [akarId, versi] of petaNaskah) {
    const urut = [...versi].sort(urutVersi);
    const berlaku = urut.find((v) => v.dipakai) ?? urut[0];
    keluargaNaskah.push({
      akarId,
      judul: berlaku.judul,
      lowongan: lowonganPer.get(akarId) ?? 0,
      versi: urut,
    });
  }

  const petaForm = new Map<string, VersiForm[]>();
  const lowonganFormPer = new Map<string, number>();
  const jenisPer = new Map<string, { id: string; nama: string }>();

  for (const f of form) {
    const kunci = kunciKeluarga(f);
    const daftar = petaForm.get(kunci) ?? [];
    daftar.push({
      id: f.id,
      versi: f.version,
      judul: f.judul,
      jenisId: f.jenisId,
      jenisNama: f.jenisRef.nama,
      terbitPada: f.publishedAt?.toISOString() ?? null,
      dipakai: f.isActive,
      disusunOleh: f.createdBy?.name ?? null,
      diubahPada: f.updatedAt.toISOString(),
      terkirim: f._count.terkirim,
      pertanyaan: f.pertanyaan.map((p) => ({
        label: p.label,
        bentuk: p.bentuk,
        hint: p.hint,
        pilihan: p.pilihan,
        wajib: p.wajib,
      })),
    });
    petaForm.set(kunci, daftar);
    if (f.akarId === null) {
      lowonganFormPer.set(kunci, f._count.paketLowongan);
      jenisPer.set(kunci, { id: f.jenisId, nama: f.jenisRef.nama });
    }
  }

  const keluargaForm: KeluargaForm[] = [];
  for (const [akarId, versi] of petaForm) {
    const urut = [...versi].sort(urutVersi);
    const berlaku = urut.find((v) => v.dipakai) ?? urut[0];
    keluargaForm.push({
      akarId,
      judul: berlaku.judul,
      jenisId: jenisPer.get(akarId)?.id ?? berlaku.jenisId,
      jenisNama: jenisPer.get(akarId)?.nama ?? berlaku.jenisNama,
      lowongan: lowonganFormPer.get(akarId) ?? 0,
      versi: urut,
    });
  }

  const naskahTerbit = keluargaNaskah.filter((k) => k.versi.some((v) => v.dipakai)).length;

  return (
    <main className="w-full px-6 py-6 lg:px-8">
      <PageHeader
        judul="Dokumen & Form"
        keterangan="Tulis naskah ketentuan, template formulir screening, lalu petakan naskah dan formulir secara dinamis untuk setiap lowongan"
      />

      {/*
        Keterangan yang selalu benar ditutup; peringatan yang menuntut tindakan
        tetap terbaca. Yang tergeser oleh empat paragraf di sini adalah daftar
        naskahnya sendiri — hal yang sebenarnya dibuka orang di halaman ini.
      */}
      <Rincian judul="Cara kerja halaman ini" className="mt-4">
        <p>
          Satu lowongan memakai <strong>satu naskah ketentuan</strong> dan boleh memakai{' '}
          <strong>beberapa form</strong>. Kandidat menerima <strong>satu tautan</strong> yang memuat
          semuanya berurutan. Pemilihannya di halaman <strong>Lowongan</strong>.
        </p>
        <p>
          Versi yang sudah terbit <strong>tidak bisa diedit</strong>. Kandidat yang menekan “setuju”
          terikat pada naskah yang dia baca. Untuk mengubahnya, buat versi baru.
        </p>
        <p>
          Menghapus naskah atau form <strong>tidak mengubah jawaban yang sudah masuk</strong>. Yang
          pernah dijawab kandidat disimpan, cuma tidak lagi muncul di pustaka ini maupun di halaman
          Lowongan.
        </p>
      </Rincian>

      <div className="mt-3 space-y-3">
        {naskahTerbit === 0 && (
          <Peringatan
            ringkas={
              <>
                <strong>Belum ada naskah yang terbit,</strong> jadi tautan screening belum bisa
                dikirim ke siapa pun.
              </>
            }
          >
            Susun satu naskah di bawah, terbitkan, lalu pilih naskahnya di halaman{' '}
            <strong>Lowongan</strong>.
          </Peringatan>
        )}

        {naskahTerbit > 0 && lowonganTanpaNaskah > 0 && (
          <Peringatan
            ringkas={
              <>
                <strong>
                  {lowonganTanpaNaskah} lowongan yang masih dibuka belum memilih naskah.
                </strong>
              </>
            }
          >
            Tautan screening untuk lowongan itu akan ditolak beserta keterangannya — pilih naskahnya
            di halaman <strong>Lowongan</strong>.
          </Peringatan>
        )}

        {lowonganSiap === 0 && (
          <Peringatan ringkas={<strong>Belum ada lowongan yang dirinci.</strong>}>
            Dua kotak pilihan di halaman kandidat — jenjang jabatan dan posisi — isinya diambil dari
            halaman <strong>Lowongan</strong>. Selama belum ada yang dirinci, naskah dan form tetap
            boleh disusun serta diterbitkan, tetapi kandidat akan menemukan kedua kotak itu kosong.
            Rinci terlebih dahulu{' '}
            {lowonganTotal > 0 ? `${lowonganTotal} lowongan yang masih dibuka` : 'lowongannya'}.
          </Peringatan>
        )}
      </div>

      <PustakaScreening
        naskah={keluargaNaskah}
        form={keluargaForm}
        jenis={pilihanJenis}
        isianBaku={ISIAN_BAKU.map((i) => ({ label: i.label, keterangan: i.keterangan }))}
      />
    </main>
  );
}

/**
 * Draf paling atas, lalu versi terbit dari yang terbaru.
 *
 * Draf di atas karena itulah yang sedang dikerjakan orang. Kalau diurutkan murni
 * menurut nomor versi, draf (yang nomornya belum ada) jatuh ke dasar daftar dan
 * pekerjaan yang belum selesai justru paling sulit ditemukan.
 */
function urutVersi(a: { versi: number | null }, b: { versi: number | null }) {
  if (a.versi === null) return -1;
  if (b.versi === null) return 1;
  return b.versi - a.versi;
}
