import { prisma } from '@/lib/prisma';
import { detikPengerjaanTes, menitPengerjaan } from '@/lib/lama-tes';
import { KODE_CONTOH } from '@/lib/simulasi-soal';
import {
  daftarForm,
  daftarJenisForm,
  daftarNaskah,
  kunciKeluarga,
} from '@/lib/screening-store';
import type { JenisFormPilihan, PeranForm } from '@/lib/screening';
import type { KeluargaNaskah, VersiNaskah } from './NaskahManager';
import type { KeluargaForm, VersiForm } from './FormManager';

/**
 * Pustaka dokumen (SoW, prescreening, tes teknis, formulir data diri) beserta
 * daftar pilihannya untuk pemetaan lowongan — SATU penyusun untuk tab Dokumen
 * DAN halaman Rincian lowongan (Tahap H2, 23 Oktober 2026).
 *
 * Dipindah dari `IsiDokumen.tsx` saat tab Pemetaan dibuang. Dua kueri untuk
 * satu daftar berarti Rincian bisa menawarkan form yang tidak ada di tab
 * Dokumen, dan tidak ada layar yang bisa menerangkan selisihnya.
 */

/** Satu pilihan pustaka: yang disimpan `akarId`-nya, bukan id versinya. */
export type PilihanDokumen = {
  akarId: string;
  judul: string;
  /** Nomor versi yang sedang berlaku; null berarti belum ada yang terbit. */
  versiAktif: number | null;
  /**
   * Soal versi yang BERLAKU, untuk prescreening — dasar jumlah soal
   * `{{pertanyaan}}` dan pemeriksaan `halanganPrescreeningWa()` di layar.
   * Kosong kalau belum ada yang terbit: itulah yang dibaca server juga.
   */
  soalBerlaku: { label: string; bentuk: VersiForm['pertanyaan'][number]['bentuk']; pilihan: string[] }[];
};

export type PilihanTest = {
  kode: string;
  nama: string;
  aktif: boolean;
  menit: number;
};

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

export async function susunPustakaDokumen() {
  const [naskah, form, jenisForm, definisiTest] = await Promise.all([
    daftarNaskah(),
    daftarForm(),
    daftarJenisForm(),
    // Yang dimatikan ikut ditampilkan supaya paket lama tetap terbaca utuh —
    // paket yang barisnya hilang dari layar terbaca seperti paket yang kosong.
    //
    // KECUALI bank soal CONTOH (`CFIT_CONTOH`, 15 September 2026, permintaan
    // HRD). Ia bukan tes yang dimatikan melainkan tes yang tidak pernah boleh
    // dikirim ke kandidat — tanpa kunci jawaban, khusus halaman Simulasi. Namanya
    // sengaja SAMA dengan CFIT asli, jadi kartunya terbaca sebagai CFIT kedua
    // yang "sedang dimatikan". `simpanPaketLowongan()` ikut menolaknya.
    prisma.testDefinition.findMany({
      where: { code: { notIn: KODE_CONTOH } },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        code: true,
        name: true,
        isActive: true,
        durationSeconds: true,
        scoringMethod: true,
        config: true,
      },
    }),
  ]);

  const pilihanTest: PilihanTest[] = definisiTest.map((t) => ({
    kode: t.code,
    nama: t.name,
    aktif: t.isActive,
    // Lama PENGERJAAN, bukan batas luar server — Kraepelin 8 menit, bukan 11;
    // CFIT 12,5 menit, bukan 45. Lihat `src/lib/lama-tes.ts`.
    menit: menitPengerjaan(detikPengerjaanTes(t)),
  }));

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
  const peranPer = new Map<string, PeranForm>();

  for (const f of form) {
    const kunci = kunciKeluarga(f);
    const daftar = petaForm.get(kunci) ?? [];
    daftar.push({
      id: f.id,
      versi: f.version,
      judul: f.judul,
      jenisId: f.jenisId,
      jenisNama: f.jenisRef?.nama ?? null,
      peran: f.peran,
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
        kunci: p.kunci,
        wajib: p.wajib,
      })),
    });
    petaForm.set(kunci, daftar);
    if (f.akarId === null) {
      lowonganFormPer.set(kunci, f._count.paketLowongan);
      if (f.jenisRef) jenisPer.set(kunci, { id: f.jenisId ?? '', nama: f.jenisRef.nama });
      peranPer.set(kunci, f.peran);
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
      // Dibaca dari baris AKAR, bukan dari versi yang kebetulan terpilih: itulah
      // yang menentukan tab mana yang menampilkannya, dan seluruh versi satu
      // keluarga selalu sama nilainya (`buatDrafForm()` menyalinnya).
      peran: peranPer.get(akarId) ?? berlaku.peran,
      lowongan: lowonganFormPer.get(akarId) ?? 0,
      versi: urut,
    });
  }

  // Satu pustaka, tiga peran. Yang memisahkan penyusun ini, bukan tiga kueri:
  // kueri yang hampir sama akan menyimpang begitu ada kolom baru yang lupa
  // ditambahkan ke salah satunya.
  const keluargaUjian = keluargaForm.filter((k) => k.peran === 'UJIAN');
  const keluargaFormBiasa = keluargaForm.filter((k) => k.peran === 'FORM');
  const keluargaPrescreening = keluargaForm.filter((k) => k.peran === 'PRESCREENING');

  /**
   * Daftar pilihan untuk pemetaan, diturunkan dari keluarga di atas. Yang belum
   * terbit IKUT beserta penandanya: HRD sering menyiapkan lowongan dan
   * dokumennya berbarengan, dan menyembunyikan yang masih draf berarti ia harus
   * mengingat sendiri untuk kembali.
   */
  const keNaskah = (k: KeluargaNaskah): PilihanDokumen => ({
    akarId: k.akarId,
    judul: k.judul,
    versiAktif: k.versi.find((v) => v.dipakai && v.versi !== null)?.versi ?? null,
    soalBerlaku: [],
  });
  const keForm = (k: KeluargaForm): PilihanDokumen => {
    const berlaku = k.versi.find((v) => v.dipakai && v.versi !== null) ?? null;
    return {
      akarId: k.akarId,
      judul: k.judul,
      versiAktif: berlaku?.versi ?? null,
      soalBerlaku: (berlaku?.pertanyaan ?? []).map((p) => ({
        label: p.label,
        bentuk: p.bentuk,
        pilihan: p.pilihan,
      })),
    };
  };

  return {
    keluargaNaskah,
    keluargaFormBiasa,
    keluargaUjian,
    keluargaPrescreening,
    pilihanJenis,
    pilihanTest,
    pilihanNaskah: keluargaNaskah.map(keNaskah),
    pilihanForm: keluargaFormBiasa.map(keForm),
    pilihanUjian: keluargaUjian.map(keForm),
    pilihanPrescreening: keluargaPrescreening.map(keForm),
  };
}

